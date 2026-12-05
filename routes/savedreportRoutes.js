// routes/savedReportRoutes.js  (STANDALONE - kasama na ang model dito)
//
// Gumagawa ng "reports" collection sa MongoDB. Bawat saved report ay
// snapshot ng appointments sa oras na ito ay sine-save.
//
// Mounted in server.js as:
//     app.use("/api/saved-reports", savedReportRoutes);
//
//     GET    /api/saved-reports          -> listahan ng saved reports
//     GET    /api/saved-reports/:id      -> isang report
//     POST   /api/saved-reports          -> mag-save ng bagong report
//                                           (body: title, from, to - optional)
//     DELETE /api/saved-reports/:id      -> burahin

import express from "express";
import mongoose from "mongoose";

// ======================================================
// MODEL - collection: "reports"
// ======================================================

const reportSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },

        // Saklaw ng report (optional)
        from: { type: Date, default: null },
        to: { type: Date, default: null },

        summary: {
            totalAppointments: { type: Number, default: 0 },
            totalClients: { type: Number, default: 0 },
            pending: { type: Number, default: 0 },
            confirmed: { type: Number, default: 0 },
            rescheduled: { type: Number, default: 0 },
            completed: { type: Number, default: 0 },
            cancelled: { type: Number, default: 0 },
            totalAmount: { type: Number, default: 0 },
            totalCollected: { type: Number, default: 0 },
            totalBalance: { type: Number, default: 0 }
        },

        // Top clients ayon sa dami ng appointment
        clients: [
            {
                name: { type: String, default: "" },
                username: { type: String, default: "" },
                count: { type: Number, default: 0 }
            }
        ],

        createdBy: { type: String, default: "" },
        createdByName: { type: String, default: "" }
    },
    { timestamps: true }
);

const Report =
    mongoose.models.SavedReport ||
    mongoose.model("SavedReport", reportSchema, "reports");

// Binabasa lang ang "appointments" collection (flexible, walang sariling schema)
const AppointmentRead =
    mongoose.models.ReportAppointmentRead ||
    mongoose.model(
        "ReportAppointmentRead",
        new mongoose.Schema({}, { strict: false }),
        "appointments"
    );

// Tinatawag sa server.js pagka-connect, para lumabas agad ang "reports"
// collection sa Atlas kahit wala pang naka-save.
export async function ensureReportsCollection() {
    try {
        await Report.createCollection();
    } catch (error) {
        // Okay lang kung existing na
    }
}

// ======================================================
// AUTH (staff lang)
// ======================================================

const STAFF_ROLES = ["admin", "owner", "tattooartist"];

function requireStaff(req, res, next) {
    if (!req.cookies || !req.cookies.userId) {
        return res.status(401).json({
            success: false,
            message: "Not logged in."
        });
    }

    if (!STAFF_ROLES.includes(req.cookies.role)) {
        return res.status(403).json({
            success: false,
            message: "You do not have access."
        });
    }

    next();
}

const router = express.Router();

// ======================================================
// LIST
// ======================================================

router.get("/", requireStaff, async (req, res) => {
    try {
        const reports = await Report
            .find({})
            .sort({ createdAt: -1 })
            .lean();

        return res.json({ success: true, reports });

    } catch (error) {
        console.error("GET /api/saved-reports", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load reports."
        });
    }
});

// ======================================================
// ISANG REPORT
// ======================================================

router.get("/:id", requireStaff, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report id."
            });
        }

        const report = await Report.findById(req.params.id).lean();

        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Report not found."
            });
        }

        return res.json({ success: true, report });

    } catch (error) {
        console.error("GET /api/saved-reports/:id", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load report."
        });
    }
});

// ======================================================
// SAVE - kinukuwenta ng server mula sa appointments
// ======================================================

router.post("/", requireStaff, async (req, res) => {
    try {
        const filter = {};

        const from = req.body.from ? new Date(req.body.from) : null;
        const to = req.body.to ? new Date(req.body.to) : null;

        if (from && isNaN(from.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid 'from' date."
            });
        }

        if (to && isNaN(to.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid 'to' date."
            });
        }

        if (from || to) {
            filter.date = {};

            if (from) { filter.date.$gte = from; }
            if (to) { filter.date.$lte = to; }
        }

        const appointments = await AppointmentRead.find(filter).lean();

        const countBy = function (status) {
            return appointments.filter(function (a) {
                return a.status === status;
            }).length;
        };

        const sum = function (field) {
            return appointments.reduce(function (total, a) {
                return total + (Number(a[field]) || 0);
            }, 0);
        };

        const clientMap = new Map();

        appointments.forEach(function (a) {
            const key = a.userId || a.clientName;

            if (!clientMap.has(key)) {
                clientMap.set(key, {
                    name: a.clientName || "",
                    username: a.username || "",
                    count: 0
                });
            }

            clientMap.get(key).count += 1;
        });

        const clients = Array
            .from(clientMap.values())
            .sort(function (a, b) { return b.count - a.count; });

        const title = (req.body.title || "").trim() ||
            "Report " + new Date().toLocaleDateString("en-PH", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });

        const report = await Report.create({
            title,
            from,
            to,
            summary: {
                totalAppointments: appointments.length,
                totalClients: clients.length,
                pending: countBy("Pending"),
                confirmed: countBy("Confirmed"),
                rescheduled: countBy("Rescheduled"),
                completed: countBy("Completed"),
                cancelled: countBy("Cancelled"),
                totalAmount: sum("amount"),
                totalCollected: sum("paymentAmount"),
                totalBalance: sum("balance")
            },
            clients,
            createdBy: req.cookies.userId,
            createdByName: req.cookies.username || ""
        });

        return res.status(201).json({ success: true, report });

    } catch (error) {
        console.error("POST /api/saved-reports", error);
        return res.status(500).json({
            success: false,
            message: "Failed to save report."
        });
    }
});

// ======================================================
// DELETE
// ======================================================

router.delete("/:id", requireStaff, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report id."
            });
        }

        const report = await Report.findByIdAndDelete(req.params.id);

        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Report not found."
            });
        }

        return res.json({ success: true });

    } catch (error) {
        console.error("DELETE /api/saved-reports/:id", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete report."
        });
    }
});

export default router;
import express from "express";
import mongoose from "mongoose";
import { imageUpload, removeImage } from "../lib/imageStore.js";

// Larawan ay iniimbak sa MongoDB (lib/imageStore.js), kaya hindi nawawala sa Render.
const upload = imageUpload;

// Ibinabalik ang multer errors bilang JSON
function uploadImage(req, res, next) {
    upload.single("image")(req, res, function (error) {
        if (!error) {
            return next();
        }

        return res.status(400).json({
            success: false,
            message: error.code === "LIMIT_FILE_SIZE"
                ? "Image is too large (max 5MB)."
                : "Upload error: " + error.message
        });
    });
}

// ======================================================
// MODEL
// ======================================================

const photoSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        caption: {
            type: String,
            default: ""
        },

        // "gallery" = tapos nang tattoo, "design" = mapipili ng client
        category: {
            type: String,
            enum: ["gallery", "design"],
            default: "gallery"
        },

        image: {
            type: String,
            required: true
        },

        uploadedBy: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

const Photo =
    mongoose.models.Photo ||
    mongoose.model("Photo", photoSchema);


const router = express.Router();

// ======================================================
// AUTH
// ======================================================

const ADMIN_ROLES = ["admin", "owner"];

// FIX: pati "owner" ay pwede na (dati "admin" lang)
function requireAdmin(req, res, next) {
    if (!req.cookies || !req.cookies.userId) {
        return res.status(401).json({
            success: false,
            message: "Not logged in."
        });
    }

    if (!ADMIN_ROLES.includes(req.cookies.role)) {
        return res.status(403).json({
            success: false,
            message: "Admins only."
        });
    }

    next();
}

// ======================================================
// LIST - bukas sa lahat (client at admin)
// ======================================================

router.get("/", async (req, res) => {
    try {
        const filter = {};

        if (req.query.category === "gallery" || req.query.category === "design") {
            filter.category = req.query.category;
        }

        const photos = await Photo
            .find(filter)
            .sort({ createdAt: -1 })
            .lean();

        return res.json({ success: true, photos });

    } catch (error) {
        console.error("GET /api/photos", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load photos."
        });
    }
});

// ======================================================
// UPLOAD - admin lang
// ======================================================

router.post("/", requireAdmin, uploadImage, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please choose an image file."
            });
        }

        const title = (req.body.title || "").trim();

        if (!title) {
            // Burahin ang na-upload na file kung kulang ang title
            await removeImage(req.file.filename);

            return res.status(400).json({
                success: false,
                message: "Title is required."
            });
        }

        const category = req.body.category === "design" ? "design" : "gallery";

        const photo = await Photo.create({
            title,
            caption: (req.body.caption || "").trim(),
            category,
            // Storage/uploads -> naseserbisyo bilang /uploads/<filename>
            image: "/uploads/" + req.file.filename,
            uploadedBy: req.cookies.username || "admin"
        });

        return res.status(201).json({ success: true, photo });

    } catch (error) {
        console.error("POST /api/photos", error);
        return res.status(500).json({
            success: false,
            message: "Failed to upload photo."
        });
    }
});

// ======================================================
// DELETE - admin lang
// ======================================================

router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid photo id."
            });
        }

        const photo = await Photo.findByIdAndDelete(req.params.id);

        if (!photo) {
            return res.status(404).json({
                success: false,
                message: "Photo not found."
            });
        }

        // Burahin din ang larawan sa database (at wala nang natitira sa disk).
        await removeImage(photo.image);

        return res.json({ success: true });

    } catch (error) {
        console.error("DELETE /api/photos/:id", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete photo."
        });
    }
});

export default router;
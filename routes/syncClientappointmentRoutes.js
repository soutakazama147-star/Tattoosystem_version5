// config/syncClientAppointments.js
//
// Gumagawa ng hiwalay na collection na "client_appointments" at awtomatikong
// kinokopya rito ang bawat appointment ng clients (galing sa "appointments").
//
// - Pagka-start ng server: kinokopya muna lahat ng umiiral na appointments.
// - Pagkatapos: nakikinig sa MongoDB change stream, kaya kahit sino ang
//   magbago (client, admin, server.js o appointmentRoutes.js), nasusunod
//   agad ang kopya (bago, binago, o binura).
//
// Mahalaga: ang "appointments" pa rin ang pangunahing collection (ito ang
// binabasa ng dashboard at reports). Ang "client_appointments" ay kopya.

import mongoose from "mongoose";

const SOURCE = "appointments";
const TARGET = "clientappointment";

async function backfill(source, target) {
    const operations = [];
    let total = 0;

    const cursor = source.find({});

    for await (const doc of cursor) {
        operations.push({
            replaceOne: {
                filter: { _id: doc._id },
                replacement: doc,
                upsert: true
            }
        });

        total += 1;

        if (operations.length >= 500) {
            await target.bulkWrite(operations, { ordered: false });
            operations.length = 0;
        }
    }

    if (operations.length) {
        await target.bulkWrite(operations, { ordered: false });
    }

    return total;
}

function watchChanges(source, target, attempt) {
    let stream;

    try {
        stream = source.watch([], { fullDocument: "updateLookup" });
    } catch (error) {
        console.warn("⚠ clientappointments sync: change stream not available.", error.message);
        return;
    }

    stream.on("change", async (change) => {
        try {
            if (change.operationType === "delete") {
                await target.deleteOne({ _id: change.documentKey._id });
                return;
            }

            if (change.fullDocument) {
                await target.replaceOne(
                    { _id: change.fullDocument._id },
                    change.fullDocument,
                    { upsert: true }
                );
            }
        } catch (error) {
            console.error("client_appointments sync error:", error.message);
        }
    });

    stream.on("error", (error) => {
        console.warn("⚠ client_appointments sync stopped:", error.message);

        // Subukan ulit ng hanggang 5 beses
        if (attempt < 5) {
            setTimeout(function () {
                watchChanges(source, target, attempt + 1);
            }, 5000 * (attempt + 1));
        }
    });
}

export async function startClientAppointmentSync() {
    try {
        const db = mongoose.connection.db;

        // Gumawa agad ng collection para lumabas sa Atlas
        const existing = await db.listCollections({ name: TARGET }).toArray();

        if (!existing.length) {
            await db.createCollection(TARGET);
        }

        const source = db.collection(SOURCE);
        const target = db.collection(TARGET);

        const copied = await backfill(source, target);

        console.log("✅ client_appointments synced (" + copied + " appointments).");

        watchChanges(source, target, 0);

    } catch (error) {
        console.error("❌ client_appointments sync failed:", error.message);
    }
}
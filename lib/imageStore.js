// lib/imageStore.js
// Nag-iimbak ng larawan sa MongoDB (hindi sa disk), kaya HINDI nawawala
// kapag nag-redeploy / nag-restart ang Render. Ang URL ay "/uploads/<filename>"
// pa rin, kaya gumagana pa rin ang lahat ng lumang code sa browser.

import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import crypto from "crypto";

const MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/bmp": ".bmp"
};

const storedImageSchema = new mongoose.Schema(
    {
        filename: { type: String, required: true, unique: true, index: true },
        mimeType: { type: String, required: true },
        size: { type: Number, default: 0 },
        data: { type: Buffer, required: true }
    },
    { timestamps: true }
);

const StoredImage =
    mongoose.models.StoredImage ||
    mongoose.model("StoredImage", storedImageSchema, "storedimages");

const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    // Walang SVG (puwedeng may script). Mali ang type = tahimik na hindi tatanggapin.
    fileFilter: function (req, file, cb) {
        cb(null, Object.prototype.hasOwnProperty.call(MIME_TO_EXT, file.mimetype));
    }
});

// Drop-in kapalit ng multer: imageUpload.single("reference")
// Pagkatapos, ang req.file.filename ay nakalagay na (katulad ng dati).
export const imageUpload = {
    single: function (fieldName) {
        const parse = memoryUpload.single(fieldName);

        return function (req, res, next) {
            parse(req, res, async function (error) {
                if (error) {
                    return next(error);
                }

                if (!req.file) {
                    return next();
                }

                try {
                    const filename =
                        Date.now() + "-" +
                        crypto.randomBytes(6).toString("hex") +
                        MIME_TO_EXT[req.file.mimetype];

                    await StoredImage.create({
                        filename,
                        mimeType: req.file.mimetype,
                        size: req.file.size || req.file.buffer.length,
                        data: req.file.buffer
                    });

                    req.file.filename = filename;
                    req.file.buffer = undefined;   // huwag nang dalhin sa memory

                    return next();
                } catch (saveError) {
                    return next(saveError);
                }
            });
        };
    }
};

// Burahin ang larawan sa database (tinatanggap ang "/uploads/x.jpg" o "x.jpg")
export async function removeImage(pathOrName) {
    const name = String(pathOrName || "").split("?")[0].split("/").pop();

    if (!name) {
        return;
    }

    try {
        await StoredImage.deleteOne({ filename: name });
    } catch (error) {
        console.error("removeImage", error.message);
    }
}

// GET /uploads/:name  -> galing sa MongoDB. Kung wala, next() para
// subukan pa ang lumang express.static folder.
export const uploadsRouter = express.Router();

uploadsRouter.get("/:name", async function (req, res, next) {
    try {
        const name = String(req.params.name || "");

        if (!/^[\w.\-]+$/.test(name)) {
            return next();
        }

        const doc = await StoredImage.findOne({ filename: name }).select("mimeType data");

        if (!doc) {
            return next();
        }

        res.set("Content-Type", doc.mimeType);
        res.set("X-Content-Type-Options", "nosniff");
        res.set("Cache-Control", "public, max-age=86400");

        return res.send(doc.data);

    } catch (error) {
        console.error("GET /uploads/:name", error);
        return next();
    }
});
// routes/photoRoutes.js
// Photos Gallery API - nakabase sa MongoDB (metadata sa "photos" collection,
// ang larawan mismo ay nasa MongoDB din via lib/imageStore.js).
// category: "design" (Tattoo Designs) o "client" (Client Photos)

import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { imageUpload, removeImage } from "../lib/imageStore.js";

const router = express.Router();

const ADMIN_ROLES = ["admin", "owner"];

// Walang enum sa category para hindi ma-reject ang "client".
// strict:false para mabasa pa rin ang mga lumang field ng dating designs.
const gallerySchema = new mongoose.Schema(
    {
        title: { type: String, default: "", trim: true },
        caption: { type: String, default: "", trim: true },
        category: { type: String, default: "design" },
        image: { type: String, default: "" }
    },
    { timestamps: true, strict: false }
);

const GalleryPhoto =
    mongoose.models.GalleryPhoto ||
    mongoose.model("GalleryPhoto", gallerySchema, "photos");

function requireLogin(req, res, next) {
    if (!req.cookies || !req.cookies.userId) {
        return res.status(401).json({ success: false, message: "Not logged in." });
    }

    next();
}

function requireAdmin(req, res, next) {
    if (!ADMIN_ROLES.includes(req.cookies && req.cookies.role)) {
        return res.status(403).json({ success: false, message: "Admins only." });
    }

    next();
}

function normalizeCategory(value) {
    return /client/i.test(String(value || "")) ? "client" : "design";
}

// GET /api/photos - lahat ng photo (designs + client)
router.get("/", requireLogin, async (req, res) => {
    try {
        const photos = await GalleryPhoto.find().sort({ createdAt: -1 }).lean();

        return res.json({ success: true, photos });

    } catch (error) {
        console.error("GET /api/photos", error);
        return res.status(500).json({ success: false, message: "Failed to load photos." });
    }
});

// POST /api/photos - admin lang; field names: title, caption, category, image
function uploadImage(req, res, next) {
    imageUpload.single("image")(req, res, (error) => {
        if (!error) {
            return next();
        }

        return res.status(400).json({
            success: false,
            message: error instanceof multer.MulterError
                ? (error.code === "LIMIT_FILE_SIZE"
                    ? "Image is too large (max 5MB)."
                    : "Upload error: " + error.message)
                : error.message
        });
    });
}

router.post("/", requireLogin, requireAdmin, uploadImage, async (req, res) => {
    try {
        const title = String(req.body.title || "").trim();
        const caption = String(req.body.caption || "").trim();
        const category = normalizeCategory(req.body.category);

        if (!title) {
            if (req.file) { await removeImage(req.file.filename); }

            return res.status(400).json({ success: false, message: "Title is required." });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please choose a JPG, PNG, GIF, WEBP or BMP image."
            });
        }

        const photo = await GalleryPhoto.create({
            title,
            caption,
            category,
            image: "/uploads/" + req.file.filename
        });

        return res.status(201).json({ success: true, photo });

    } catch (error) {
        console.error("POST /api/photos", error);
        return res.status(500).json({ success: false, message: "Failed to save photo." });
    }
});

// DELETE /api/photos/:id - admin lang
router.delete("/:id", requireLogin, requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid photo id." });
        }

        const photo = await GalleryPhoto.findByIdAndDelete(req.params.id);

        if (!photo) {
            return res.status(404).json({ success: false, message: "Photo not found." });
        }

        if (typeof photo.image === "string" && photo.image.startsWith("/uploads/")) {
            await removeImage(photo.image);
        }

        return res.json({ success: true });

    } catch (error) {
        console.error("DELETE /api/photos/:id", error);
        return res.status(500).json({ success: false, message: "Failed to delete photo." });
    }
});

export default router;
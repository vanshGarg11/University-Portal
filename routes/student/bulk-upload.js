const express = require("express");
const router = express.Router();
const multer = require("multer");
const Assignment = require("../../models/Assignment");
const { studentAuth } = require("../../middleware/roleAuth");
const fs = require("fs");
const path = require("path");

// MULTER STORAGE - Use uploads/assignments folder
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = "uploads/assignments";
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'assignment-' + uniqueSuffix + path.extname(file.originalname));
    }
});

// FILTER ONLY PDFs
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    } else {
        cb(new Error("Only PDF files allowed"), false);
    }
};

// MULTER CONFIG
const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// GET BULK UPLOAD PAGE
router.get("/", studentAuth, (req, res) => {
    res.render("student/bulk-upload", {
        user: req.session.user,
        error: req.query.error || null
    });
});

// POST BULK FILES
router.post("/", studentAuth, upload.array("files", 5), async (req, res) => {
    try {
        const { description, category } = req.body;
        const files = req.files;

        if (!files || files.length === 0) {
            return res.render("student/bulk-upload", {
                user: req.session.user,
                error: "Please select at least one PDF file."
            });
        }

        if (files.length > 5) {
            return res.render("student/bulk-upload", {
                user: req.session.user,
                error: "Maximum 5 files allowed at once."
            });
        }

        // 🔥 UNIQUE BATCH ID
        const batchId = Date.now();

        // SAVE ALL FILES
        for (let file of files) {
            await Assignment.create({
                student: req.session.user.id,
                title: file.originalname.replace('.pdf', ''),
                description,
                category,
                fileUrl: file.filename, // Just filename
                status: "Draft",
                batchId
            });
        }

        // REDIRECT TO SUMMARY PAGE
        return res.redirect(`/student/bulk-summary/${batchId}`);
    } catch (err) {
        console.error('Bulk upload error:', err);
        let msg = "Upload failed";
        if (err.message && err.message.includes("PDF")) msg = "Only PDF files allowed";
        if (err.message && err.message.includes("File too large")) msg = "Each file must be under 10MB";

        res.render("student/bulk-upload", {
            user: req.session.user,
            error: msg
        });
    }
});

module.exports = router;

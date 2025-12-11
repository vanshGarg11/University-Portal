const express = require("express");
const router = express.Router();
const upload = require("../../middleware/upload");
const Assignment = require("../../models/Assignment");
const User = require("../../models/User");
const { studentAuth } = require("../../middleware/roleAuth");

// UPLOAD PAGE
router.get("/", studentAuth, async (req, res) => {
    const user = await User.findById(req.session.user.id).lean();
    
    res.render("student/upload-assignment", {
        user,
        error: req.query.error || null,
        success: req.query.success || null
    });
});

// HANDLE UPLOAD
router.post("/", studentAuth, upload.single("file"), async (req, res) => {
    try {
        const user = await User.findById(req.session.user.id).lean();
        
        if (!req.file) {
            return res.render("student/upload-assignment", {
                user,
                error: "Please upload a PDF file",
                success: null
            });
        }

        const { title, description, category } = req.body;

        await Assignment.create({
            student: req.session.user.id,
            title,
            description,
            category,
            fileUrl: req.file.filename,
            status: "Draft"
        });

        res.redirect('/student/assignments?success=uploaded');
    } catch (err) {
        console.log(err);
        const user = await User.findById(req.session.user.id).lean();
        
        let msg = "Something went wrong";
        if (err.message && err.message.includes("PDF")) msg = "Only PDF files are allowed";
        if (err.message && err.message.includes("File too large")) msg = "Maximum file size is 10MB";

        res.render("student/upload-assignment", {
            user,
            error: msg,
            success: null
        });
    }
});

module.exports = router;

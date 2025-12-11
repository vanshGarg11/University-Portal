const express = require("express");
const router = express.Router();
const Assignment = require("../../models/Assignment");
const User = require("../../models/User");
const { studentAuth } = require("../../middleware/roleAuth");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const mongoose = require("mongoose");
const upload = multer({ dest: "uploads/" });

// ============================================
// GET ALL ASSIGNMENTS
// ============================================
router.get("/assignments", studentAuth, async (req, res) => {
    try {
        console.log('📋 Fetching assignments for:', req.session.user.id);

        const assignments = await Assignment.find({
            student: req.session.user.id
        })
        .populate("reviewer", "name")
        .sort({ createdAt: -1 })
        .lean();

        const professors = await User.find({
            role: { $regex: /^professor$/i }
        }).select("name _id");

        console.log('✅ Found', assignments.length, 'assignments');

        res.render("student/my-assignments", {
            user: req.session.user,
            assignments,
            professors,
            error: req.query.error || null,
            success: req.query.success || null,
            query: req.query  // ✅ ADD THIS
        });
    } catch (err) {
        console.error('❌ Assignment fetch error:', err);
        res.status(500).send("Error loading assignments");
    }
});

// ============================================
// DELETE ASSIGNMENT (MUST BE BEFORE /:id ROUTE)
// ============================================
router.post("/assignments/delete/:id", studentAuth, async (req, res) => {
    try {
        console.log('🗑️ Deleting assignment:', req.params.id);

        const assignment = await Assignment.findOne({
            _id: req.params.id,
            student: req.session.user.id
        });

        if (!assignment) {
            console.log('❌ Assignment not found');
            return res.redirect("/student/assignments?error=notfound");
        }

        // Delete file from uploads
        const filePath = path.join(__dirname, "../../uploads", assignment.fileUrl);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log('✅ File deleted:', assignment.fileUrl);
        }

        await Assignment.findByIdAndDelete(req.params.id);
        console.log('✅ Assignment deleted successfully');

        res.redirect("/student/assignments?success=deleted");
    } catch (err) {
        console.error('❌ Delete error:', err);
        res.redirect("/student/assignments?error=delete_failed");
    }
});

// ============================================
// SUBMIT ASSIGNMENT FOR REVIEW
// ============================================
router.post("/assignments/:id/submit", studentAuth, async (req, res) => {
    try {
        console.log('📤 Submitting assignment:', req.params.id);

        const assignment = await Assignment.findOne({
            _id: req.params.id,
            student: req.session.user.id
        });

        if (!assignment) {
            console.log('❌ Assignment not found');
            return res.redirect("/student/assignments?error=notfound");
        }

        if (assignment.status !== "Draft") {
            return res.redirect("/student/assignments?error=already_submitted");
        }

        // Get reviewer from form
        const reviewerId = req.body.professor;
        
        if (!reviewerId) {
            return res.redirect("/student/assignments?error=no_reviewer_selected");
        }

        assignment.status = "Submitted";
        assignment.reviewer = reviewerId;
        assignment.isLocked = true;
        
        if (!assignment.history) {
            assignment.history = [];
        }
        assignment.history.push({
            action: "Submitted",
            date: new Date()
        });

        await assignment.save();

        console.log('✅ Assignment submitted successfully');
        res.redirect("/student/assignments?success=submitted");
    } catch (err) {
        console.error('❌ Submit error:', err);
        res.redirect("/student/assignments?error=submit_failed");
    }
});

// ============================================
// VIEW ASSIGNMENT DETAILS (MUST BE AFTER DELETE & SUBMIT)
// ============================================
router.get("/assignments/:id", studentAuth, async (req, res) => {
    try {
        console.log('👀 Viewing assignment:', req.params.id);

        // Validate ObjectId
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            console.log('❌ Invalid ObjectId:', req.params.id);
            return res.redirect("/student/assignments?error=invalid_id");
        }

        const assignment = await Assignment.findOne({
            _id: req.params.id,
            student: req.session.user.id
        })
        .populate("reviewer", "name email")
        .populate("history.reviewer", "name");

        if (!assignment) {
            console.log('❌ Assignment not found');
            return res.redirect("/student/assignments?error=notfound");
        }

        res.render("student/assignment-details", {
            user: req.session.user,
            assignment,
            query: req.query
        });
    } catch (err) {
        console.error('❌ View error:', err);
        res.redirect("/student/assignments?error=view_failed");
    }
});

// ============================================
// RESUBMIT PAGE
// ============================================
router.get("/assignments/:id/resubmit", studentAuth, async (req, res) => {
    try {
        const assignment = await Assignment.findOne({
            _id: req.params.id,
            student: req.session.user.id
        }).lean();

        if (!assignment) {
            return res.redirect("/student/assignments?error=notfound");
        }

        res.render("student/resubmit-assignment", {
            user: req.session.user,
            assignment
        });
    } catch (err) {
        console.log(err);
        res.redirect("/student/assignments?error=resubmit_page_error");
    }
});

// ============================================
// RESUBMIT POST
// ============================================
router.post(
    "/assignments/:id/resubmit",
    studentAuth,
    upload.single("file"),
    async (req, res) => {
        try {
            const assignment = await Assignment.findOne({
                _id: req.params.id,
                student: req.session.user.id
            });

            if (!assignment) {
                return res.redirect("/student/assignments?error=notfound");
            }

            // Store in history
            if (!assignment.history) {
                assignment.history = [];
            }
            
            assignment.history.push({
                fileUrl: assignment.fileUrl,
                description: assignment.description,
                status: assignment.status,
                reviewer: assignment.reviewer,
                rejectionRemarks: assignment.rejectionRemarks || ""
            });

            // Update description
            assignment.description = req.body.description || assignment.description;

            // Update file if new uploaded
            if (req.file) {
                const oldFile = path.join(__dirname, "../../uploads", assignment.fileUrl);
                if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
                assignment.fileUrl = req.file.filename;
            }

            // Reset status
            assignment.status = "Submitted";
            assignment.rejectionRemarks = "";
            assignment.isLocked = true;

            await assignment.save();
            res.redirect("/student/assignments?success=resubmitted");
        } catch (err) {
            console.log(err);
            res.redirect("/student/assignments?error=resubmit_failed");
        }
    }
);

// ============================================
// VIEW PDF
// ============================================
router.get("/view-pdf/:filename", studentAuth, (req, res) => {
    const filePath = path.join(__dirname, "../../uploads", req.params.filename);
    if (!fs.existsSync(filePath)) {
        return res.status(404).send("PDF not found");
    }
    res.sendFile(filePath);
});

// ============================================
// DOWNLOAD PDF
// ============================================
router.get("/download/:filename", studentAuth, (req, res) => {
    const filePath = path.join(__dirname, "../../uploads", req.params.filename);
    if (!fs.existsSync(filePath)) {
        return res.status(404).send("File not found");
    }
    res.download(filePath);
});

module.exports = router;

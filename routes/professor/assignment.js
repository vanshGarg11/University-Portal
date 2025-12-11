// routes/professor/assignment.js

const express = require("express");
const router = express.Router();
const path = require("path");
const Assignment = require("../../models/Assignment");
const mongoose = require("mongoose");
const { sendOTP, sendRejectionNotification, sendApprovalNotification } = require("../../config/nodemailer");

// Professor Auth Middleware
const professorAuth = (req, res, next) => {
    if (!req.session.user || !["Professor", "HOD"].includes(req.session.user.role)) {
        return res.redirect("/auth/login");
    }
    next();
};


/* =======================================================
   GET ASSIGNMENT DETAILS PAGE
======================================================= */
router.get("/:id", professorAuth, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.redirect("/professor/dashboard?error=invalid_id");
        }

        const assignment = await Assignment.findOne({
            _id: req.params.id,
            reviewer: req.session.user.id
        })
        .populate("student", "name email phone")
        .populate("history.reviewer", "name")
        .lean();

        if (!assignment) {
            return res.redirect("/professor/dashboard?error=not_found");
        }

        res.render("professor/assignment-details", {
            assignment,
            user: req.session.user,
            query: req.query
        });

    } catch (err) {
        console.error("Assignment Details Error:", err);
        res.redirect("/professor/dashboard?error=server_error");
    }
});



/* =======================================================
   VIEW PDF FILE
======================================================= */
router.get("/view-pdf/:filename", professorAuth, (req, res) => {
    const filePath = path.join(__dirname, "../../uploads/assignments", req.params.filename);
    res.contentType("application/pdf");

    res.sendFile(filePath, (err) => {
        if (err) {
            console.error("PDF Error:", err);
            res.status(404).send("PDF Not Found");
        }
    });
});



/* =======================================================
   DOWNLOAD PDF
======================================================= */
router.get("/download/:filename", professorAuth, (req, res) => {
    const filePath = path.join(__dirname, "../../uploads/assignments", req.params.filename);

    res.download(filePath, (err) => {
        if (err) {
            console.error("Download Error:", err);
            res.status(404).send("File Not Found");
        }
    });
});



/* =======================================================
   REQUEST OTP FOR APPROVAL
======================================================= */
router.post("/:id/request-otp", professorAuth, async (req, res) => {
    try {
        const { signature, remark } = req.body;

        if (!signature || signature.trim().length < 3) {
            return res.redirect(`/professor/assignment/${req.params.id}?error=invalid_signature`);
        }

        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) return res.redirect("/professor/dashboard?error=not_found");

        if (assignment.status !== "Submitted") {
            return res.redirect(`/professor/assignment/${req.params.id}?error=already_reviewed`);
        }

        // Generate OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        req.session.pendingApproval = {
            assignmentId: req.params.id,
            otp,
            signature,
            remark: remark || "",
            expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
        };

        // SEND OTP EMAIL
        const sent = await sendOTP(
            req.session.user.email,
            otp,
            req.session.user.name || "Professor"
        );

        if (!sent) {
            console.log("❌ OTP Email Sending Failed");
            return res.redirect(`/professor/assignment/${req.params.id}?error=email_failed`);
        }

        console.log("📩 OTP Email Sent to:", req.session.user.email);

        res.redirect(`/professor/assignment/${req.params.id}/verify-otp`);

    } catch (err) {
        console.error("OTP Request Error:", err);
        res.redirect(`/professor/assignment/${req.params.id}?error=otp_failed`);
    }
});



/* =======================================================
   VERIFY OTP PAGE
======================================================= */
router.get("/:id/verify-otp", professorAuth, async (req, res) => {

    const pending = req.session.pendingApproval;

    if (!pending || pending.assignmentId !== req.params.id) {
        return res.redirect(`/professor/assignment/${req.params.id}?error=no_pending_otp`);
    }

    const assignment = await Assignment.findById(req.params.id)
        .populate("student", "name email")
        .lean();

    if (!assignment) return res.redirect("/professor/dashboard?error=not_found");

    res.render("professor/verify-otp", {
        assignment,
        assignmentId: req.params.id,
        email: req.session.user.email,
        user: req.session.user,
        query: req.query
    });
});



/* =======================================================
   VERIFY OTP → APPROVE ASSIGNMENT
======================================================= */
router.post("/:id/verify-otp", professorAuth, async (req, res) => {
    try {
        const { otp } = req.body;
        const pending = req.session.pendingApproval;

        if (!pending || pending.assignmentId !== req.params.id) {
            return res.redirect(`/professor/assignment/${req.params.id}?error=no_pending_otp`);
        }

        if (Date.now() > pending.expiresAt) {
            delete req.session.pendingApproval;
            return res.redirect(`/professor/assignment/${req.params.id}?error=otp_expired`);
        }

        if (otp !== pending.otp) {
            return res.redirect(`/professor/assignment/${req.params.id}/verify-otp?error=invalid_otp`);
        }

        const assignment = await Assignment.findById(pending.assignmentId)
            .populate("student", "name email");

        if (!assignment) return res.redirect("/professor/dashboard?error=not_found");

        assignment.status = "Approved";
        assignment.signature = pending.signature;

        assignment.history.push({
            action: "Approved",
            reviewer: req.session.user.id,
            remark: pending.remark,
            signature: pending.signature,
            date: new Date()
        });

        await assignment.save();
        delete req.session.pendingApproval;

        // SEND APPROVAL EMAIL TO STUDENT
        await sendApprovalNotification(
            assignment.student.email,
            assignment.student.name,
            assignment.title,
            req.session.user.name,
            pending.remark || ""
        );

        res.redirect("/professor/dashboard?success=approved");

    } catch (err) {
        console.error("Verify OTP Error:", err);
        res.redirect(`/professor/assignment/${req.params.id}?error=verify_failed`);
    }
});



/* =======================================================
   REJECT ASSIGNMENT (FULL FIXED VERSION)
======================================================= */
router.post("/:id/reject", professorAuth, async (req, res) => {
    try {
        const { remark } = req.body;

        // Validate feedback
        if (!remark || remark.trim().length < 10) {
            return res.redirect(`/professor/assignment/${req.params.id}?error=remark_too_short`);
        }

        // Fetch assignment + student info
        const assignment = await Assignment.findById(req.params.id)
            .populate("student", "name email");

        if (!assignment) {
            return res.redirect("/professor/dashboard?error=not_found");
        }

        if (assignment.status !== "Submitted") {
            return res.redirect("/professor/dashboard?error=already_reviewed");
        }

        // Apply rejection
        assignment.status = "Rejected";
        assignment.rejectionRemarks = remark;

        // Clear reviewer so student can resubmit
        assignment.reviewer = null;
        assignment.signature = null;

        // Add history entry
        assignment.history.push({
            action: "Rejected",
            reviewer: req.session.user.id,
            remark,
            date: new Date()
        });

        await assignment.save();

        // Send rejection email
        try {
            const { sendRejectionNotification } = require("../../config/nodemailer");
            await sendRejectionNotification(
                assignment.student.email,
                assignment.student.name,
                assignment.title,
                req.session.user.name,
                remark
            );
        } catch (emailErr) {
            console.error("Email error (rejection):", emailErr);
        }

        return res.redirect("/professor/dashboard?success=rejected");

    } catch (err) {
        console.error("Reject Error:", err);
        return res.redirect(`/professor/assignment/${req.params.id}?error=reject_failed`);
    }
});


module.exports = router;
    
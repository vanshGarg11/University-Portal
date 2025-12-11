// routes/professor/reviews.js
const express = require("express");
const router = express.Router();
const path = require("path");
const mongoose = require("mongoose");

const Assignment = require("../../models/Assignment");
const User = require("../../models/User");
const Otp = require("../../models/Otp");
const { sendOTP, sendApprovalNotification } = require("../../config/nodemailer");

// Middleware to check if user is professor / HOD
const professorAuth = (req, res, next) => {
  if (!req.session.user || !["Professor", "HOD"].includes(req.session.user.role)) {
    return res.redirect("/auth/login");
  }
  next();
};

// ============================================
// GET ALL ASSIGNMENTS FOR REVIEW
// ============================================
router.get("/", professorAuth, async (req, res) => {
  try {
    console.log("📋 Loading assignments for professor:", req.session.user.name);

    const assignments = await Assignment.find({
      reviewer: req.session.user.id,
      status: { $in: ["Submitted", "Approved", "Rejected"] }
    })
      .populate("student", "name email department")
      .sort({ createdAt: -1 })
      .lean();

    console.log("✅ Found", assignments.length, "assignments for review");

    res.render("professor/reviews-list", {
      user: req.session.user,
      assignments,
      error: req.query.error || null,
      success: req.query.success || null,
      query: req.query
    });
  } catch (err) {
    console.error("❌ Reviews page error:", err);
    res.status(500).send("Error loading reviews");
  }
});

// ============================================
// GET SINGLE ASSIGNMENT DETAILS
// ============================================
router.get("/:id", professorAuth, async (req, res) => {
  try {
    console.log("👀 Viewing assignment:", req.params.id);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.redirect("/professor/reviews?error=invalid_id");
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      reviewer: req.session.user.id
    })
      .populate("student", "name email department")
      .populate("history.reviewer", "name")
      .lean();

    if (!assignment) {
      console.log("❌ Assignment not found");
      return res.redirect("/professor/reviews?error=notfound");
    }

    console.log("✅ Assignment loaded:", assignment.title);

    res.render("professor/review-details", {
      user: req.session.user,
      assignment,
      query: req.query
    });
  } catch (err) {
    console.error("❌ View assignment error:", err);
    res.redirect("/professor/reviews?error=view_failed");
  }
});

// ============================================
// VIEW PDF IN BROWSER
// ============================================
router.get("/view-pdf/:filename", professorAuth, (req, res) => {
  try {
    const filePath = path.join(__dirname, "../../uploads/assignments", req.params.filename);
    res.contentType("application/pdf");
    res.sendFile(filePath, (err) => {
      if (err) {
        console.error("❌ PDF view error:", err);
        res.status(404).send("PDF not found");
      }
    });
  } catch (err) {
    console.error("❌ PDF view error:", err);
    res.status(500).send("Error viewing PDF");
  }
});

// ============================================
// DOWNLOAD PDF
// ============================================
router.get("/download/:filename", professorAuth, (req, res) => {
  try {
    const filePath = path.join(__dirname, "../../uploads/assignments", req.params.filename);
    res.download(filePath, req.params.filename, (err) => {
      if (err) {
        console.error("❌ PDF download error:", err);
        res.status(404).send("PDF not found");
      }
    });
  } catch (err) {
    console.error("❌ PDF download error:", err);
    res.status(500).send("Error downloading PDF");
  }
});

// ============================================
// REQUEST OTP FOR APPROVAL
// ============================================
router.post("/:id/request-otp", professorAuth, async (req, res) => {
  try {
    console.log("📧 Requesting OTP for assignment:", req.params.id);

    const { signature, remark } = req.body;

    if (!signature || signature.trim().length < 3) {
      return res.redirect(`/professor/reviews/${req.params.id}?error=invalid_signature`);
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      reviewer: req.session.user.id
    }).populate("student", "name email");

    if (!assignment) {
      return res.redirect("/professor/reviews?error=notfound");
    }

    if (assignment.status !== "Submitted") {
      return res.redirect(`/professor/reviews/${req.params.id}?error=already_reviewed`);
    }

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in session (10 min)
    req.session.pendingApproval = {
      assignmentId: req.params.id,
      otp,
      signature: signature.trim(),
      remark: (remark || "").trim(),
      expiresAt: Date.now() + 10 * 60 * 1000
    };

    // Also store in DB (5 min TTL via schema)
    await Otp.create({
      email: req.session.user.email,
      otp
    });

    // Send OTP email to professor
    const sent = await sendOTP(
      req.session.user.email,
      otp,
      req.session.user.name || "Professor"
    );

    if (!sent) {
      console.log("❌ Failed to send OTP email");
      return res.redirect(`/professor/reviews/${req.params.id}?error=otp_email_failed`);
    }

    console.log("🔑 OTP Generated:", otp);
    console.log("📧 OTP email sent to:", req.session.user.email);

    res.redirect(`/professor/reviews/${req.params.id}/verify-otp`);
  } catch (err) {
    console.error("❌ OTP request error:", err);
    res.redirect(`/professor/reviews/${req.params.id}?error=otp_failed`);
  }
});

// ============================================
// VERIFY OTP PAGE
// ============================================
router.get("/:id/verify-otp", professorAuth, async (req, res) => {
  if (
    !req.session.pendingApproval ||
    req.session.pendingApproval.assignmentId !== req.params.id
  ) {
    return res.redirect(`/professor/reviews/${req.params.id}?error=no_pending_otp`);
  }

  const assignment = await Assignment.findOne({
    _id: req.params.id,
    reviewer: req.session.user.id
  }).lean();

  res.render("professor/verify-otp", {
    user: req.session.user,
    assignmentId: req.params.id,
    email: req.session.user.email,
    assignment,
    query: req.query
  });
});

// ============================================
// VERIFY OTP AND APPROVE
// ============================================
router.post("/:id/verify-otp", professorAuth, async (req, res) => {
  try {
    const { otp } = req.body;

    if (
      !req.session.pendingApproval ||
      req.session.pendingApproval.assignmentId !== req.params.id
    ) {
      return res.redirect(`/professor/reviews/${req.params.id}?error=no_pending_otp`);
    }

    // Expiry
    if (Date.now() > req.session.pendingApproval.expiresAt) {
      delete req.session.pendingApproval;
      return res.redirect(`/professor/reviews/${req.params.id}?error=otp_expired`);
    }

    // Match OTP (against session; DB copy is optional)
    if (otp !== req.session.pendingApproval.otp) {
      return res.redirect(`/professor/reviews/${req.params.id}/verify-otp?error=invalid_otp`);
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      reviewer: req.session.user.id
    }).populate("student", "name email");

    if (!assignment) {
      return res.redirect("/professor/reviews?error=notfound");
    }

    // Approve
    assignment.status = "Approved";
    assignment.signature = req.session.pendingApproval.signature;

    if (!assignment.history) assignment.history = [];
    assignment.history.push({
      action: "Approved",
      reviewer: req.session.user.id,
      remark: req.session.pendingApproval.remark,
      signature: req.session.pendingApproval.signature,
      date: new Date()
    });

    await assignment.save();

    // Optional: notify student
    if (assignment.student && assignment.student.email) {
      await sendApprovalNotification(
        assignment.student.email,
        assignment.student.name,
        assignment.title,
        req.session.user.name,
        req.session.pendingApproval.remark
      );
    }

    delete req.session.pendingApproval;

    console.log("✅ Assignment approved with OTP verification");
    res.redirect("/professor/reviews?success=approved");
  } catch (err) {
    console.error("❌ OTP verification error:", err);
    res.redirect(`/professor/reviews/${req.params.id}?error=verify_failed`);
  }
});

// ============================================
// REJECT ASSIGNMENT
// ============================================
router.post("/:id/reject", professorAuth, async (req, res) => {
  try {
    console.log("❌ Rejecting assignment:", req.params.id);

    const { remark } = req.body;

    if (!remark || remark.trim().length < 10) {
      return res.redirect(`/professor/reviews/${req.params.id}?error=remark_required`);
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      reviewer: req.session.user.id
    });

    if (!assignment) {
      return res.redirect("/professor/reviews?error=notfound");
    }

    if (assignment.status !== "Submitted") {
      return res.redirect(`/professor/reviews/${req.params.id}?error=already_reviewed`);
    }

    assignment.status = "Rejected";
    assignment.rejectionRemarks = remark.trim();
    assignment.isLocked = false;

    if (!assignment.history) assignment.history = [];
    assignment.history.push({
      action: "Rejected",
      reviewer: req.session.user.id,
      remark: remark.trim(),
      date: new Date()
    });

    await assignment.save();

    console.log("✅ Assignment rejected");
    res.redirect("/professor/reviews?success=rejected");
  } catch (err) {
    console.error("❌ Reject error:", err);
    res.redirect(`/professor/reviews/${req.params.id}?error=reject_failed`);
  }
});

module.exports = router;

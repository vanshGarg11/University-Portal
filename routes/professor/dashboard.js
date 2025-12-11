// routes/professor/dashboard.js
const express = require("express");
const router = express.Router();
const Assignment = require("../../models/Assignment");
const User = require("../../models/User");

// professor auth middleware
const professorAuth = (req, res, next) => {
  if (!req.session.user || !["Professor", "HOD"].includes(req.session.user.role)) {
    return res.redirect("/auth/login");
  }
  next();
};

router.get("/", professorAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.user.id).lean();

    // pending reviews
    const pendingReviews = await Assignment.find({
      reviewer: req.session.user.id,
      status: "Submitted"
    }).populate("student", "name email").sort({ createdAt: 1 }).lean();

    // stats
    const totalPending = pendingReviews.length;
    const totalReviewed = await Assignment.countDocuments({
      reviewer: req.session.user.id,
      status: { $in: ["Approved", "Rejected"] }
    });
    const approvedCount = await Assignment.countDocuments({ reviewer: req.session.user.id, status: "Approved" });
    const rejectedCount = await Assignment.countDocuments({ reviewer: req.session.user.id, status: "Rejected" });

    const recentActivity = await Assignment.find({
      reviewer: req.session.user.id,
      status: { $in: ["Approved", "Rejected"] }
    }).populate("student", "name").sort({ updatedAt: -1 }).limit(5).lean();

    // compute daysPending
    const today = new Date();
    pendingReviews.forEach(a => {
      a.daysPending = Math.ceil((today - new Date(a.createdAt)) / (1000 * 60 * 60 * 24));
    });

    res.render("professor/dashboard", {
      user,
      pendingReviews,
      totalPending,
      totalReviewed,
      approvedCount,
      rejectedCount,
      recentActivity,
      query: req.query
    });
  } catch (err) {
    console.error("Professor dashboard error:", err);
    res.redirect("/auth/login");
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();
const Assignment = require("../../models/Assignment");

const professorAuth = (req, res, next) => {
    if (!req.session.user || !["Professor", "HOD"].includes(req.session.user.role)) {
        return res.redirect("/auth/login");
    }
    next();
};

// ================================
// ALL ASSIGNMENTS LIST PAGE
// ================================
router.get("/", professorAuth, async (req, res) => {
    try {
        const assignments = await Assignment.find({
            reviewer: req.session.user.id
        })
        .populate("student", "name email")
        .sort({ createdAt: -1 })
        .lean();

        res.render("professor/assignments", {
            user: req.session.user,
            assignments,
            active: "assignments"
        });

    } catch (err) {
        console.error("Assignments Page Error:", err);
        res.send("Error loading assignments.");
    }
});

module.exports = router;

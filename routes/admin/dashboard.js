const express = require("express");
const router = express.Router();
const adminAuth = require("../../middleware/adminAuth");

// Models
const Department = require("../../models/Department");
const User = require("../../models/User");

router.get("/", adminAuth, async (req, res) => {
    try {
        const totalDepartments = await Department.countDocuments();
        const totalStudents = await User.countDocuments({ role: "Student" });
        const totalProfessors = await User.countDocuments({ role: "Professor" });
        const totalHods = await User.countDocuments({ role: "HOD" });
        const totalAdmins = await User.countDocuments({ role: "Admin" });

        const recentUsers = await User.find()
            .sort({ _id: -1 })
            .limit(5)
            .lean();

        res.render("admin/admin-dashboard", {
            admin: req.session.user,   // ⭐ FIXED
            totalDepartments,
            totalStudents,
            totalProfessors,
            totalHods,
            totalAdmins,
            recentUsers,
            active: "dashboard"
        });

    } catch (err) {
        console.log(err);
        res.send("Dashboard Error");
    }
});

module.exports = router;

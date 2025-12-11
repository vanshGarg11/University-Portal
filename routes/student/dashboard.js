const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Assignment = require("../../models/Assignment");
const { studentAuth } = require("../../middleware/roleAuth");

router.get("/", studentAuth, async (req, res) => {
    try {
        const studentId = req.session.user.id;
        const studentObjectId = new mongoose.Types.ObjectId(studentId);

        // Count assignments by status
        const statusCounts = await Assignment.aggregate([
            { $match: { student: studentObjectId } },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        const counts = {
            Draft: 0,
            Submitted: 0,
            Approved: 0,
            Rejected: 0
        };

        statusCounts.forEach(s => {
            counts[s._id] = s.count;
        });

        // Last 5 assignments
        const recentAssignments = await Assignment.find({ student: studentObjectId })
            .sort({ createdAt: -1 })
            .limit(5)
            .lean();

        res.render("student/student-dashboard", {
            user: req.session.user,
            counts,
            recentAssignments,
            active: "dashboard"
        });

    } catch (err) {
        console.log(err);
        res.send("Dashboard Error");
    }
});

module.exports = router;

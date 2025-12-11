const express = require("express");
const router = express.Router();
const Assignment = require("../../models/Assignment");
const { studentAuth } = require("../../middleware/roleAuth");

router.get("/:batchId", studentAuth, async (req, res) => {
    const { batchId } = req.params;

    const assignments = await Assignment.find({ batchId }).sort({ createdAt: -1 });

    res.render("student/bulk-summary", {
        user: req.session.user,
        assignments,
        batchId
    });
});

module.exports = router;

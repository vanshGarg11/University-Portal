const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { studentAuth } = require("../../middleware/roleAuth");

// VIEW PDF
router.get("/:filename", studentAuth, (req, res) => {
    try {
        const filename = req.params.filename;
        const filePath = path.join(__dirname, '..', '..', 'uploads', 'assignments', filename);
        
        if (fs.existsSync(filePath)) {
            res.sendFile(filePath);
        } else {
            res.status(404).send('File not found');
        }
    } catch (error) {
        console.error('View PDF error:', error);
        res.status(500).send('Error loading PDF');
    }
});

module.exports = router;

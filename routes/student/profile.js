const express = require("express");
const router = express.Router();
const User = require("../../models/User");
const { studentAuth } = require("../../middleware/roleAuth");
const bcrypt = require("bcrypt");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Configure Multer for Profile Photos
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const dir = './uploads/profiles';
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        const uniqueName = `profile-${req.session.user.id}-${Date.now()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'));
        }
    }
});

// VIEW PROFILE
router.get("/", studentAuth, async (req, res) => {
    const user = await User.findById(req.session.user.id).lean();
    res.render("student/profile", {
        user,
        query: req.query
    });
});

// UPDATE PROFILE
router.post("/update", studentAuth, async (req, res) => {
    try {
        const { name, email, phone } = req.body;
        await User.findByIdAndUpdate(req.session.user.id, {
            name,
            email,
            phone
        });
        return res.redirect("/student/profile?success=updated");
    } catch (err) {
        console.log(err);
        return res.redirect("/student/profile?error=update");
    }
});

// UPLOAD PROFILE PHOTO
router.post("/upload-photo", studentAuth, upload.single("profilePhoto"), async (req, res) => {
    try {
        if (!req.file) {
            return res.redirect("/student/profile?error=nofile");
        }

        const user = await User.findById(req.session.user.id);

        // Delete old profile photo if exists
        if (user.profilePhoto) {
            const oldPhotoPath = path.join(__dirname, '../..', 'uploads', 'profiles', user.profilePhoto);
            if (fs.existsSync(oldPhotoPath)) {
                fs.unlinkSync(oldPhotoPath);
            }
        }

        // Update with new photo
        user.profilePhoto = req.file.filename;
        await user.save();

        // Update session
        req.session.user.profilePhoto = req.file.filename;

        return res.redirect("/student/profile?success=photo");
    } catch (err) {
        console.log(err);
        return res.redirect("/student/profile?error=photo");
    }
});

// CHANGE PASSWORD
router.post("/change-password", studentAuth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const user = await User.findById(req.session.user.id);
        const match = await bcrypt.compare(oldPassword, user.password);

        if (!match) {
            return res.redirect("/student/profile?error=password");
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();
        return res.redirect("/student/profile?success=password");
    } catch (err) {
        console.log(err);
        return res.redirect("/student/profile?error=1");
    }
});

module.exports = router;

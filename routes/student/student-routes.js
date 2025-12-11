const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure directories exist
const profileDir = 'uploads/profiles';
const assignmentDir = 'uploads/assignments';

if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
}

if (!fs.existsSync(assignmentDir)) {
    fs.mkdirSync(assignmentDir, { recursive: true });
}

// ==========================================
// PROFILE IMAGE UPLOAD CONFIGURATION
// ==========================================
const profileStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/profiles/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const profileUpload = multer({
    storage: profileStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files (jpg, png, gif) are allowed!'));
        }
    }
});

// ==========================================
// ASSIGNMENT PDF UPLOAD CONFIGURATION
// ==========================================
const assignmentStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/assignments/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'assignment-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const assignmentUpload = multer({
    storage: assignmentStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: function (req, file, cb) {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed!'));
        }
    }
});

// ==========================================
// ROUTES
// ==========================================

// Profile Image Upload Route
router.post('/profile/upload-image', 
    isAuthenticated, 
    profileUpload.single('profileImage'), 
    async (req, res) => {
        try {
            if (!req.file) {
                return res.redirect('/student/profile?error=nofile');
            }

            // Delete old profile image if exists
            const user = await User.findById(req.user._id);
            if (user.image && user.image !== '/src/images/default-profile.png') {
                const oldImagePath = path.join(__dirname, '..', user.image);
                if (fs.existsSync(oldImagePath)) {
                    fs.unlinkSync(oldImagePath);
                }
            }

            const imageUrl = `/uploads/profiles/${req.file.filename}`;
            
            // Update user's profile image
            await User.findByIdAndUpdate(req.user._id, {
                image: imageUrl
            });

            res.redirect('/student/profile?success=image');
        } catch (error) {
            console.error('Profile image upload error:', error);
            res.redirect('/student/profile?error=upload');
        }
    }
);

// Assignment Upload Route
router.post('/upload', 
    isAuthenticated, 
    assignmentUpload.single('file'), 
    async (req, res) => {
        try {
            if (!req.file) {
                return res.redirect('/student/upload?error=nofile');
            }

            const { title, description, category } = req.body;

            const newAssignment = new Assignment({
                title,
                description,
                category,
                fileUrl: req.file.filename,
                student: req.user._id,
                status: 'Draft'
            });

            await newAssignment.save();
            res.redirect('/student/assignments?success=uploaded');
        } catch (error) {
            console.error('Assignment upload error:', error);
            res.redirect('/student/upload?error=upload');
        }
    }
);

// Bulk Upload Route
router.post('/bulk-upload',
    isAuthenticated,
    assignmentUpload.array('files', 5), // Max 5 files
    async (req, res) => {
        try {
            if (!req.files || req.files.length === 0) {
                return res.redirect('/student/bulk-upload?error=nofiles');
            }

            const { description, category } = req.body;

            // Create multiple assignments
            const assignments = req.files.map(file => ({
                title: file.originalname.replace('.pdf', ''),
                description,
                category,
                fileUrl: file.filename,
                student: req.user._id,
                status: 'Draft'
            }));

            await Assignment.insertMany(assignments);
            res.redirect('/student/assignments?success=bulk');
        } catch (error) {
            console.error('Bulk upload error:', error);
            res.redirect('/student/bulk-upload?error=upload');
        }
    }
);

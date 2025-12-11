const express = require("express");
const router = express.Router();
const Department = require("../../models/Department");
const adminAuth = require("../../middleware/adminAuth");

// LIST DEPARTMENTS
router.get("/", adminAuth, async (req, res) => {
    const filterType = req.query.type || "All";
    let query = {};

    if (filterType !== "All") {
        query.type = filterType;
    }

    const departments = await Department.find(query).lean();

    // ⭐ IMPORTANT: Fetch user counts for each department
    const User = require("../../models/User");

    for (let dept of departments) {
        dept.userCount = await User.countDocuments({ department: dept._id });
    }

    res.render("admin/departments-list", {
        departments,
        filterType,
        totalPages: 1,
        currentPage: 1,
        active: "departments"
    });
});

// CREATE PAGE
router.get("/create", adminAuth, (req, res) => {
    res.render("admin/create-department", {
        active: "departments"   // ⭐ FIX
    });
});

// CREATE POST
router.post("/create", adminAuth, async (req, res) => {
    try {
        const { name, type, address } = req.body;

        await Department.create({ name, type, address });

        res.redirect("/admin/departments");
    } catch (err) {
        console.log(err);
        res.send("Error creating department");
    }
});

// DELETE
router.get("/delete/:id", adminAuth, async (req, res) => {
    await Department.findByIdAndDelete(req.params.id);
    res.redirect("/admin/departments");
});
// EDIT PAGE
router.get("/edit/:id", adminAuth, async (req, res) => {
    try {
        const department = await Department.findById(req.params.id).lean();

        if (!department) return res.send("Department not found");

        res.render("admin/edit-department", {
            department,
            active: "departments"
        });

    } catch (err) {
        console.log(err);
        res.send("Error opening edit page");
    }
});
// UPDATE DEPARTMENT
router.post("/edit/:id", adminAuth, async (req, res) => {
    try {
        const { name, type, address } = req.body;

        await Department.findByIdAndUpdate(req.params.id, {
            name,
            type,
            address
        });

        res.redirect("/admin/departments");

    } catch (err) {
        console.log(err);
        res.send("Error updating department");
    }
});

module.exports = router;

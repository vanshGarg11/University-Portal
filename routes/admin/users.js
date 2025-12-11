const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");

const User = require("../../models/User");
const Department = require("../../models/Department");
const adminAuth = require("../../middleware/adminAuth");
const { sendCredentialsEmail } = require("../../config/nodemailer");

// USERS LIST
router.get("/", adminAuth, async (req, res) => {
  const filterRole = req.query.role || "All";
  const page = parseInt(req.query.page) || 1;
  const limit = 10;

  let query = {};
  if (filterRole !== "All") query.role = filterRole;

  const totalUsers = await User.countDocuments(query);
  const totalPages = Math.ceil(totalUsers / limit);

  const users = await User.find(query)
    .populate("department")
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  res.render("admin/users-list", {
    users,
    filterRole,
    totalPages,
    currentPage: page,
    active: "users"
  });
});

// CREATE USER PAGE
router.get("/create", adminAuth, async (req, res) => {
  const departments = await Department.find().lean();
  res.render("admin/create-user", {
    departments,
    active: "users"
  });
});

// CREATE USER + SEND EMAIL
router.post("/create", adminAuth, async (req, res) => {
  try {
    const { name, email, password, role, department } = req.body;

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      department: department || null
    });

    // Send email
    const emailStatus = await sendCredentialsEmail({
      name,
      email,
      password,
      role,
      department
    });

    console.log("📧 EMAIL STATUS:", emailStatus);

    res.redirect("/admin/users");

  } catch (err) {
    console.log("❌ ERROR CREATING USER:", err);
    res.send("Error creating user");
  }
});

// EDIT USER PAGE
router.get("/edit/:id", adminAuth, async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  const departments = await Department.find().lean();

  res.render("admin/edit-user", {
    user,
    departments,
    active: "users"
  });
});

// UPDATE USER
router.post("/edit/:id", adminAuth, async (req, res) => {
  try {
    const { name, email, role, department } = req.body;

    await User.findByIdAndUpdate(req.params.id, {
      name,
      email,
      role,
      department: department || null
    });

    res.redirect("/admin/users");

  } catch (err) {
    console.log("❌ ERROR UPDATING USER:", err);
    res.send("Error updating user");
  }
});

// DELETE USER
router.get("/delete/:id", adminAuth, async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.redirect("/admin/users");
});

module.exports = router;

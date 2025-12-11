const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Otp = require("../models/otp");

// ✅ CORRECT IMPORT (fixes sendOtpEmail is not a function)
const { sendOtpEmail } = require("../config/nodemailer");

const router = express.Router();

/* ==========================================================
   LOGIN PAGE
========================================================== */
router.get("/login", (req, res) => {
  res.render("login", { error: null });
});

/* ==========================================================
   LOGIN POST
========================================================== */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.render("login", { error: "Invalid email or password" });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.render("login", { error: "Invalid email or password" });
    }

    // Save session
    req.session.user = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    // Redirect based on role
    if (user.role === "Admin") return res.redirect("/admin/dashboard");
    if (user.role === "Student") return res.redirect("/student/dashboard");
    if (user.role === "Professor") return res.redirect("/professor/dashboard");
    if (user.role === "HOD") return res.redirect("/hod/dashboard");

    res.redirect("/auth/login");

  } catch (err) {
    console.log(err);
    res.render("login", { error: "Something went wrong" });
  }
});

/* ==========================================================
   LOGOUT
========================================================== */
router.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/auth/login");
  });
});

/* ==========================================================
   FORGOT PASSWORD PAGE
========================================================== */
router.get("/forgot", (req, res) => {
  res.render("forgot", { error: null });
});

/* ==========================================================
   SEND OTP TO EMAIL
========================================================== */
router.post("/forgot", async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.render("forgot", { error: "Email not found" });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Delete previous OTPs for safety
    await Otp.deleteMany({ email });

    // Save new OTP
    await Otp.create({ email, otp });

    // Send OTP Email
    await sendOtpEmail(email, otp);

    res.render("verify-otp", {
      email,
      error: null
    });

  } catch (err) {
    console.log("❌ OTP SEND ERROR:", err);
    res.render("forgot", { error: "Something went wrong" });
  }
});

/* ==========================================================
   VERIFY OTP PAGE
========================================================== */
router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    const validOtp = await Otp.findOne({ email, otp });
    if (!validOtp) {
      return res.render("verify-otp", {
        email,
        error: "Invalid OTP. Try again."
      });
    }

    // OTP matched – allow reset
    res.render("reset-password", {
      email,
      error: null
    });

  } catch (err) {
    console.log(err);
    res.render("verify-otp", {
      email,
      error: "Something went wrong"
    });
  }
});

/* ==========================================================
   RESET PASSWORD
========================================================== */
router.post("/reset-password", async (req, res) => {
  try {
    const { email, password } = req.body;

    const hashed = await bcrypt.hash(password, 10);

    await User.findOneAndUpdate(
      { email },
      { password: hashed }
    );

    // Cleanup
    await Otp.deleteMany({ email });

    res.redirect("/auth/login");

  } catch (err) {
    console.log(err);
    res.render("reset-password", {
      email,
      error: "Something went wrong"
    });
  }
});

module.exports = router;

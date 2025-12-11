const express = require("express");
const session = require("express-session");
const path = require("path");
require("./config/db");
require("dotenv").config();

const app = express();

// Middlewares
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Sessions
app.use(
  session({
    secret: process.env.SESSION_SECRET || "secret123",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60, httpOnly: true }
  })
);

// View Engine
app.set("view engine", "ejs");
app.set("views", "./views");

// Static Files
app.use(express.static("public"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// AUTH ROUTES
app.use("/auth", require("./routes/auth"));

// ADMIN ROUTES
app.use("/admin/dashboard", require("./routes/admin/dashboard"));
app.use("/admin/departments", require("./routes/admin/departments"));
app.use("/admin/users", require("./routes/admin/users"));

// PROFESSOR ROUTES (FINAL)
app.use("/professor/dashboard", require("./routes/professor/dashboard"));
app.use("/professor/assignment", require("./routes/professor/assignment")); // NEW MERGED FILE
app.use("/professor/assignments", require("./routes/professor/assignments-page"));


// STUDENT ROUTES
app.use("/student/dashboard", require("./routes/student/dashboard"));
app.use("/student/profile", require("./routes/student/profile"));
app.use("/student/upload", require("./routes/student/upload"));
app.use("/student/bulk-upload", require("./routes/student/bulk-upload"));
app.use("/student/bulk-summary", require("./routes/student/bulk-summary"));
app.use("/student/view-pdf", require("./routes/student/view-pdf"));
app.use("/student", require("./routes/student/assignments"));

// HOME REDIRECT
app.get("/", (req, res) => {
  if (!req.session.user) return res.redirect("/auth/login");

  switch (req.session.user.role) {
    case "Admin": return res.redirect("/admin/dashboard");
    case "Student": return res.redirect("/student/dashboard");
    case "Professor": return res.redirect("/professor/dashboard");
    case "HOD": return res.redirect("/hod/dashboard");
    default: return res.redirect("/auth/login");
  }
});

// 404 HANDLER
app.use((req, res) => {
  console.log("❌ 404:", req.url);
  res.status(404).send(`
    <h1>404 - Page Not Found</h1>
    <p>The page <strong>${req.url}</strong> does not exist.</p>
    <a href="/">Go Home</a>
  `);
});

// SERVER START
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

module.exports = app;

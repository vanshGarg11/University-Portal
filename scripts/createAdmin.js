const bcrypt = require("bcryptjs");
const User = require("../models/User");
require("../config/db"); // Connect to DB

async function createAdmin() {
  try {
    console.log("📌 Creating admin...");

    const hashed = await bcrypt.hash("Admin@1234", 10);

    const admin = await User.create({
      name: "Admin",
      email: "admin@university.com",
      password: hashed,
      role: "Admin"
    });

    console.log("✅ Admin created:", admin);

  } catch (err) {
    console.error("❌ ERROR:", err);
  }

  process.exit();
}

createAdmin();

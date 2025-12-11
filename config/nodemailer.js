// config/nodemailer.js
require("dotenv").config();
const nodemailer = require("nodemailer");

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Verify SMTP connection
transporter.verify((error) => {
  if (error) {
    console.log("❌ SMTP ERROR:", error);
  } else {
    console.log("📧 SMTP READY: Connected Successfully");
  }
});

// Escape HTML
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* ---------- Credentials email ---------- */
async function sendCredentialsEmail({ email, password, role, department, name }) {
  try {
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2 style="color: #2563eb; margin-bottom: 5px;">University Assignment Portal</h2>
        <p>Hello <strong>${escapeHtml(name || "User")}</strong>,</p>
        <p>Your account has been created. Here are your login credentials:</p>

        <div style="background:#f3f4f6; padding:12px 16px; border-radius:6px; margin:20px 0;">
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Password:</strong> ${escapeHtml(password)}</p>
          <p><strong>Role:</strong> ${escapeHtml(role)}</p>
          <p><strong>Department:</strong> ${escapeHtml(department || "N/A")}</p>
        </div>

        <p>You can log in here:</p>
        <a href="${process.env.PORTAL_URL}" style="color:#2563eb;">${process.env.PORTAL_URL}</a>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: "Your Account Credentials",
      html
    });

    console.log("📩 EMAIL SENT TO:", email);
    return true;
  } catch (error) {
    console.log("❌ Mail Error (Credentials):", error);
    return false;
  }
}

/* ---------- Generic OTP email ---------- */
async function sendOtpEmail(email, otp) {
  try {
    const html = `
      <div style="background:#f1f5ff; padding:40px; font-family:'Segoe UI', sans-serif;">
        <div style="max-width:500px; background:#fff; margin:auto; padding:30px; border-radius:14px; box-shadow:0 4px 20px rgba(0,0,0,0.1);">
          <h1 style="text-align:center; color:#3f51b5;">University Portal</h1>
          <p style="text-align:center; color:#607d8b;">Secure OTP Verification</p>
          <hr>
          <p>Your OTP Code is:</p>
          <h2 style="text-align:center; font-size:32px; color:#3f51b5; letter-spacing:5px;">
            ${otp}
          </h2>
          <p>This OTP is valid for <strong>5 minutes</strong>. Please do not share it.</p>
          <hr>
          <p style="text-align:center; font-size:12px; color:#8a8a8a;">
            © ${new Date().getFullYear()} University Portal
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: "Your OTP Code",
      html
    });

    console.log("📩 OTP EMAIL SENT TO:", email);
    return true;
  } catch (error) {
    console.log("❌ Mail Error (OTP):", error);
    return false;
  }
}

/* ---------- Simple OTP generator ---------- */
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/* ---------- Professor OTP for assignment approval ---------- */
async function sendOTP(email, otp, professorName) {
  try {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px solid #6B8DD6;">
        <div style="background: linear-gradient(135deg, #6B8DD6, #8B9FD9); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0;">🎓 Assignment Review Verification</h1>
        </div>
        
        <div style="padding: 30px; background: #f9f9f9;">
          <p style="font-size: 16px; color: #333;">Hello <strong>${escapeHtml(professorName || "Professor")}</strong>,</p>
          <p style="font-size: 14px; color: #666;">
            You are about to approve an assignment. Please use the following OTP to verify your action:
          </p>
          
          <div style="background: white; padding: 20px; text-align: center; margin: 20px 0; border: 2px dashed #6B8DD6;">
            <h2 style="color: #6B8DD6; font-size: 36px; margin: 0; letter-spacing: 8px;">${otp}</h2>
          </div>
          
          <p style="font-size: 14px; color: #666;">
            This OTP is valid for <strong>10 minutes</strong>.
          </p>
          
          <p style="font-size: 12px; color: #999; margin-top: 30px;">
            If you did not request this action, please ignore this email.
          </p>
        </div>
        
        <div style="background: #333; padding: 20px; text-align: center; color: white;">
          <p style="margin: 0; font-size: 12px;">© ${new Date().getFullYear()} University Portal. All rights reserved.</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: "Assignment Review OTP - University Portal",
      html
    });

    console.log("📩 PROFESSOR OTP SENT TO:", email);
    return true;
  } catch (error) {
    console.error("❌ Mail Error (Professor OTP):", error);
    return false;
  }
}

/* ---------- Student approval notification ---------- */
async function sendApprovalNotification(studentEmail, studentName, assignmentTitle, professorName, remarks) {
  try {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px solid #27AE60;">
        <div style="background: linear-gradient(135deg, #27AE60, #6FCF97); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0;">✅ Assignment Approved!</h1>
        </div>
        
        <div style="padding: 30px; background: #f9f9f9;">
          <p style="font-size: 16px; color: #333;">Hello <strong>${escapeHtml(studentName)}</strong>,</p>
          <p style="font-size: 14px; color: #666;">
            Great news! Your assignment has been <strong style="color: #27AE60;">APPROVED</strong> by Professor ${escapeHtml(professorName)}.
          </p>
          
          <div style="background: white; padding: 20px; margin: 20px 0; border-left: 4px solid #27AE60;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Assignment Details</h3>
            <p style="margin: 5px 0; color: #666;"><strong>Title:</strong> ${escapeHtml(assignmentTitle)}</p>
            <p style="margin: 5px 0; color: #666;"><strong>Status:</strong> <span style="color: #27AE60;">Approved</span></p>
          </div>
          
          ${remarks ? `
          <div style="background: #e8f5e9; padding: 15px; margin: 20px 0; border-radius: 5px;">
            <h4 style="margin: 0 0 10px 0; color: #27AE60;">Professor's Feedback:</h4>
            <p style="margin: 0; color: #333; font-style: italic;">"${escapeHtml(remarks)}"</p>
          </div>` : ""}
          
          <p style="font-size: 14px; color: #666;">
            Keep up the great work! 🎉
          </p>
        </div>
        
        <div style="background: #333; padding: 20px; text-align: center; color: white;">
          <p style="margin: 0; font-size: 12px;">© ${new Date().getFullYear()} University Portal. All rights reserved.</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: studentEmail,
      subject: "✅ Assignment Approved - University Portal",
      html
    });

    console.log("📩 APPROVAL NOTIFICATION SENT TO:", studentEmail);
    return true;
  } catch (error) {
    console.error("❌ Mail Error (Approval Notification):", error);
    return false;
  }
}
/* ---------- Student rejection notification ---------- */
async function sendRejectionNotification(studentEmail, studentName, assignmentTitle, professorName, remarks) {
  try {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px solid #E74C3C;">
        <div style="background: linear-gradient(135deg, #E74C3C, #FF7A7A); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0;">❗ Assignment Rejected</h1>
        </div>
        
        <div style="padding: 30px; background: #f9f9f9;">
          <p style="font-size: 16px; color: #333;">Hello <strong>${escapeHtml(studentName)}</strong>,</p>
          <p style="font-size: 14px; color: #666;">
            Your assignment <strong>${escapeHtml(assignmentTitle)}</strong> was <strong style="color:#E74C3C;">rejected</strong> by Professor ${escapeHtml(professorName)}.
          </p>

          <div style="background:#fff3f3; border-left:4px solid #E74C3C; padding:12px 16px; margin:20px 0;">
            <h4 style="margin:0 0 6px 0; color:#E74C3C;">Feedback:</h4>
            <p style="margin:0; font-style:italic;">"${escapeHtml(remarks)}"</p>
          </div>

          <p style="font-size: 14px; color: #666;">
            Please review the feedback, correct your work, and resubmit.
          </p>
        </div>

        <div style="background: #333; padding: 20px; text-align: center; color: white;">
          <p style="margin: 0; font-size: 12px;">© ${new Date().getFullYear()} University Portal. All rights reserved.</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: studentEmail,
      subject: "❗ Assignment Rejected – Feedback Provided",
      html
    });

   // console.log("📩 REJECTION EMAIL SENT TO:", studentEmail);
    return true;
  } catch (error) {
    //console.error("❌ Mail Error (Rejection Notification):", error);
    return false;
  }
}


module.exports = {
  transporter,
  sendCredentialsEmail,
  sendOtpEmail,
  generateOTP,
  sendOTP,
  sendApprovalNotification,
  sendRejectionNotification 
};

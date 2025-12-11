const nodemailer = require('nodemailer');
require('dotenv').config();

// Create transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Generate OTP
function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send OTP Email
async function sendOTP(email, otp, professorName) {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Assignment Review OTP - University Portal',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px solid #6B8DD6;">
                <div style="background: linear-gradient(135deg, #6B8DD6, #8B9FD9); padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0;">🎓 Assignment Review Verification</h1>
                </div>
                
                <div style="padding: 30px; background: #f9f9f9;">
                    <p style="font-size: 16px; color: #333;">Hello <strong>${professorName}</strong>,</p>
                    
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
                    <p style="margin: 0; font-size: 12px;">© 2025 University Portal. All rights reserved.</p>
                </div>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        return true;
    } catch (error) {
        console.error('Email sending error:', error);
        return false;
    }
}

// Send Approval Notification to Student
async function sendApprovalNotification(studentEmail, studentName, assignmentTitle, professorName, remarks) {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: studentEmail,
        subject: '✅ Assignment Approved - University Portal',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px solid #27AE60;">
                <div style="background: linear-gradient(135deg, #27AE60, #6FCF97); padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0;">✅ Assignment Approved!</h1>
                </div>
                
                <div style="padding: 30px; background: #f9f9f9;">
                    <p style="font-size: 16px; color: #333;">Hello <strong>${studentName}</strong>,</p>
                    
                    <p style="font-size: 14px; color: #666;">
                        Great news! Your assignment has been <strong style="color: #27AE60;">APPROVED</strong> by Professor ${professorName}.
                    </p>
                    
                    <div style="background: white; padding: 20px; margin: 20px 0; border-left: 4px solid #27AE60;">
                        <h3 style="margin: 0 0 10px 0; color: #333;">Assignment Details</h3>
                        <p style="margin: 5px 0; color: #666;"><strong>Title:</strong> ${assignmentTitle}</p>
                        <p style="margin: 5px 0; color: #666;"><strong>Status:</strong> <span style="color: #27AE60;">Approved</span></p>
                    </div>
                    
                    ${remarks ? `
                    <div style="background: #e8f5e9; padding: 15px; margin: 20px 0; border-radius: 5px;">
                        <h4 style="margin: 0 0 10px 0; color: #27AE60;">Professor's Feedback:</h4>
                        <p style="margin: 0; color: #333; font-style: italic;">"${remarks}"</p>
                    </div>
                    ` : ''}
                    
                    <p style="font-size: 14px; color: #666;">
                        Keep up the great work! 🎉
                    </p>
                </div>
                
                <div style="background: #333; padding: 20px; text-align: center; color: white;">
                    <p style="margin: 0; font-size: 12px;">© 2025 University Portal. All rights reserved.</p>
                </div>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        return true;
    } catch (error) {
        console.error('Email sending error:', error);
        return false;
    }
}

module.exports = {
    generateOTP,
    sendOTP,
    sendApprovalNotification
};

// In-memory OTP storage (valid for 10 minutes)
const otpStore = new Map();

function storeOTP(email, otp, data) {
    otpStore.set(email, {
        otp,
        data,
        expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
    });
}

function verifyOTP(email, otp) {
    const stored = otpStore.get(email);
    
    if (!stored) {
        return { valid: false, message: 'No OTP found. Please request again.' };
    }
    
    if (Date.now() > stored.expiresAt) {
        otpStore.delete(email);
        return { valid: false, message: 'OTP expired. Please request again.' };
    }
    
    if (stored.otp !== otp) {
        return { valid: false, message: 'Invalid OTP. Please try again.' };
    }
    
    const data = stored.data;
    otpStore.delete(email);
    return { valid: true, data };
}

function deleteOTP(email) {
    otpStore.delete(email);
}

module.exports = {
    storeOTP,
    verifyOTP,
    deleteOTP
};

const mongoose = require("mongoose");

const AssignmentSchema = new mongoose.Schema({
    student: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User", 
        required: true 
    },
    title: { 
        type: String, 
        required: true 
    },
    description: { 
        type: String 
    },
    category: { 
        type: String, 
        required: true 
    },
    fileUrl: { 
        type: String, 
        required: true 
    },
    status: { 
        type: String, 
        enum: ["Draft", "Submitted", "Approved", "Rejected"], 
        default: "Draft" 
    },
    reviewer: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User" 
    },
    signature: { 
        type: String 
    },
    signatureHash: { 
        type: String 
    },
    history: [{
        action: { type: String },
        reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        remark: { type: String },
        signature: { type: String },
        date: { type: Date, default: Date.now }
    }],
    createdAt: { 
        type: Date, 
        default: Date.now 
    },
    updatedAt: { 
        type: Date, 
        default: Date.now 
    }
});

module.exports = mongoose.model("Assignment", AssignmentSchema);
    
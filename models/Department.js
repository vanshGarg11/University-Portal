const mongoose = require("mongoose");

// --- FIX APPLIED ---
// code field no longer uses null (null creates duplicate key problem)
// now default = "" (empty string is allowed for many documents)
const departmentSchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: true, 
        unique: true 
    },

    type: { 
        type: String, 
        required: true, 
        enum: ["UG", "PG", "Research"] 
    },

    address: { 
        type: String, 
        required: true 
    },

    createdAt: { 
        type: Date, 
        default: Date.now 
    },

    // FIXED CODE FIELD
    code: {
        type: String,
        default: ""   // <-- IMPORTANT FIX
        // no unique index here
        // no null value here
        // no automatic unique index issues now
    }
});

module.exports = mongoose.model("Department", departmentSchema);

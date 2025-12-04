// models/User.js
const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    passwordHash: {
        type: String,
        required: true,
    },
    // add profile fields later if needed
}, {
    timestamps: true,
});

module.exports = mongoose.model('User', UserSchema);

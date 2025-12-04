// models/Habit.js
const mongoose = require('mongoose');

const HabitSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    active: { type: Boolean, default: true },
    // optional: tracking metadata
    color: { type: String, default: '#3b82f6' },
}, {
    timestamps: true,
});

module.exports = mongoose.model('Habit', HabitSchema);

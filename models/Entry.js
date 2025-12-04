// models/Entry.js
const mongoose = require('mongoose');

const EntrySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    habit: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
    date: { type: Date, required: true }, // store as UTC date for the day
    completed: { type: Boolean, default: false },
    note: { type: String, default: '' },
}, {
    timestamps: true,
});

EntrySchema.index({ user: 1, habit: 1, date: 1 }, { unique: true }); // one entry per habit/day per user

module.exports = mongoose.model('Entry', EntrySchema);

// routes/entries.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Entry = require('../models/Entry');
const Habit = require('../models/Habit');
const mongoose = require('mongoose');
const { toUTCDateMidnight } = require('../utils/validators');

/**
 * POST /api/entries
 * body: { habitId, date (ISO or yyyy-mm-dd), completed, note }
 */
router.post('/', auth, async (req, res, next) => {
    try {
        const { habitId, date, completed = true, note = '' } = req.body;
        if (!habitId || !date) { const err = new Error('habitId and date are required'); err.status = 400; return next(err); }
        if (!mongoose.Types.ObjectId.isValid(habitId)) { const err = new Error('Invalid habitId'); err.status = 400; return next(err); }

        const habit = await Habit.findOne({ _id: habitId, user: req.user.id });
        if (!habit) { const err = new Error('Habit not found'); err.status = 404; return next(err); }

        const utcMidnight = toUTCDateMidnight(date);
        if (!utcMidnight) { const err = new Error('Invalid date'); err.status = 400; return next(err); }

        const entry = await Entry.findOneAndUpdate(
            { user: req.user.id, habit: habitId, date: utcMidnight },
            { $set: { completed: !!completed, note: note || '' } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        res.status(201).json(entry);
    } catch (err) {
        if (err.code === 11000) { const e = new Error('Entry already exists'); e.status = 409; return next(e); }
        next(err);
    }
});

/**
 * POST /api/entries/bulk
 * body: { entries: [{ habitId, date, completed?, note? }, ...] }
 * Upserts each entry. Returns summary { imported: N, errors: [...] }
 */
router.post('/bulk', auth, async (req, res, next) => {
    try {
        const { entries } = req.body;
        if (!Array.isArray(entries) || entries.length === 0) {
            const err = new Error('entries array is required'); err.status = 400; return next(err);
        }

        const results = { imported: 0, errors: [] };

        // We'll process sequentially to keep logic simple and deterministic
        for (let i = 0; i < entries.length; i++) {
            const item = entries[i];
            if (!item || !item.habitId || !item.date) {
                results.errors.push({ index: i, error: 'habitId and date required' });
                continue;
            }
            if (!mongoose.Types.ObjectId.isValid(item.habitId)) {
                results.errors.push({ index: i, error: 'Invalid habitId' });
                continue;
            }
            const habit = await Habit.findOne({ _id: item.habitId, user: req.user.id });
            if (!habit) {
                results.errors.push({ index: i, error: 'Habit not found or not owned by user' });
                continue;
            }
            const utcMidnight = toUTCDateMidnight(item.date);
            if (!utcMidnight) {
                results.errors.push({ index: i, error: 'Invalid date' });
                continue;
            }

            try {
                await Entry.findOneAndUpdate(
                    { user: req.user.id, habit: item.habitId, date: utcMidnight },
                    { $set: { completed: !!item.completed, note: item.note || '' } },
                    { upsert: true, new: false, setDefaultsOnInsert: true }
                );
                results.imported++;
            } catch (errInner) {
                results.errors.push({ index: i, error: 'DB error', details: errInner.message || errInner });
            }
        }

        res.json(results);
    } catch (err) { next(err); }
});

/**
 * GET /api/entries
 * Query params optional: habitId, from, to
 */
router.get('/', auth, async (req, res, next) => {
    try {
        const { habitId, from, to } = req.query;
        const filter = { user: req.user.id };

        if (habitId) {
            if (!mongoose.Types.ObjectId.isValid(habitId)) { const err = new Error('Invalid habitId'); err.status = 400; return next(err); }
            filter.habit = habitId;
        }

        if (from || to) {
            filter.date = {};
            if (from) {
                const f = toUTCDateMidnight(from);
                if (!f) { const err = new Error('Invalid from date'); err.status = 400; return next(err); }
                filter.date.$gte = f;
            }
            if (to) {
                const t = toUTCDateMidnight(to);
                if (!t) { const err = new Error('Invalid to date'); err.status = 400; return next(err); }
                filter.date.$lte = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 23, 59, 59));
            }
        }

        const entries = await Entry.find(filter).sort({ date: -1 });
        res.json(entries);
    } catch (err) { next(err); }
});

module.exports = router;

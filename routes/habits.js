// routes/habits.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Habit = require('../models/Habit');
const Entry = require('../models/Entry');
const mongoose = require('mongoose');
const { isNonEmptyString } = require('../utils/validators');

// GET /api/habits
router.get('/', auth, async (req, res, next) => {
    try {
        const habits = await Habit.find({ user: req.user.id }).sort({ createdAt: -1 });
        res.json(habits);
    } catch (err) { next(err); }
});

// POST /api/habits
router.post('/', auth, async (req, res, next) => {
    try {
        const { title, description, color } = req.body;
        if (!isNonEmptyString(title)) {
            const err = new Error('Title is required');
            err.status = 400;
            return next(err);
        }
        const habit = new Habit({
            user: req.user.id,
            title: title.trim(),
            description: description || '',
            color: color || undefined,
        });
        await habit.save();
        res.status(201).json(habit);
    } catch (err) { next(err); }
});

// POST /api/habits/:id/toggle
router.post('/:id/toggle', auth, async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            const err = new Error('Invalid habit id'); err.status = 400; return next(err);
        }
        const habit = await Habit.findOne({ _id: id, user: req.user.id });
        if (!habit) { const err = new Error('Habit not found'); err.status = 404; return next(err); }

        if (typeof req.body.active === 'boolean') habit.active = req.body.active;
        else habit.active = !habit.active;

        await habit.save();
        res.json(habit);
    } catch (err) { next(err); }
});

// DELETE /api/habits/:id  -- deletes habit and its entries
router.delete('/:id', auth, async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            const err = new Error('Invalid habit id'); err.status = 400; return next(err);
        }
        const habit = await Habit.findOneAndDelete({ _id: id, user: req.user.id });
        if (!habit) { const err = new Error('Habit not found'); err.status = 404; return next(err); }

        // delete related entries
        await Entry.deleteMany({ habit: id, user: req.user.id });
        res.json({ success: true, message: 'Habit and related entries deleted' });
    } catch (err) { next(err); }
});

// GET /api/habits/:id/stats  (unchanged behavior)
router.get('/:id/stats', auth, async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) { const err = new Error('Invalid habit id'); err.status = 400; return next(err); }
        const habit = await Habit.findOne({ _id: id, user: req.user.id });
        if (!habit) { const err = new Error('Habit not found'); err.status = 404; return next(err); }

        // overall stats
        const agg = await Entry.aggregate([
            { $match: { habit: habit._id, user: mongoose.Types.ObjectId(req.user.id) } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    completed: { $sum: { $cond: ['$completed', 1, 0] } },
                },
            },
        ]);

        const overall = agg[0] || { total: 0, completed: 0 };

        // last 30 days stats
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
        const recentAgg = await Entry.aggregate([
            { $match: { habit: habit._id, user: mongoose.Types.ObjectId(req.user.id), date: { $gte: thirtyDaysAgo } } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    completed: { $sum: { $cond: ['$completed', 1, 0] } },
                },
            },
        ]);
        const recent = recentAgg[0] || { total: 0, completed: 0 };

        const overallPercent = overall.total ? Math.round((overall.completed / overall.total) * 100) : 0;
        const recentPercent = recent.total ? Math.round((recent.completed / recent.total) * 100) : 0;

        res.json({
            habitId: habit._id,
            overall: { total: overall.total, completed: overall.completed, percent: overallPercent },
            last30Days: { total: recent.total, completed: recent.completed, percent: recentPercent },
        });
    } catch (err) { next(err); }
});

module.exports = router;

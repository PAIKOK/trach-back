// routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const { isNonEmptyString } = require('../utils/validators');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

// Signup
router.post('/signup', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!isNonEmptyString(email) || !isNonEmptyString(password) || password.length < 6) {
            const err = new Error('Email and password (min 6 chars) required');
            err.status = 400;
            return next(err);
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            const err = new Error('User already exists');
            err.status = 409;
            return next(err);
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = new User({ email: normalizedEmail, passwordHash });
        await user.save();

        const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({ token, user: { id: user._id, email: user.email } });
    } catch (err) {
        next(err);
    }
});

// Login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
            const err = new Error('Email and password required');
            err.status = 400;
            return next(err);
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            const err = new Error('Invalid credentials');
            err.status = 401;
            return next(err);
        }

        const match = await bcrypt.compare(password, user.passwordHash);
        if (!match) {
            const err = new Error('Invalid credentials');
            err.status = 401;
            return next(err);
        }

        const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

        res.json({ token, user: { id: user._id, email: user.email } });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

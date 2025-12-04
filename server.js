// server.js (defensive)
// Paste exactly this file to replace your current server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const dbConnect = require('./config/db');

const app = express();
app.use(express.json());

// --------------------
// CORS (simple, safe default)
// --------------------
const rawOrigins = process.env.CORS_ORIGIN || '*';
const allowedOrigins = rawOrigins === '*' ? ['*'] : rawOrigins.split(',').map(s => s.trim()).filter(Boolean);
let allowCredentials = String(process.env.CORS_ALLOW_CREDENTIALS || 'false').toLowerCase() === 'true';
if (allowedOrigins.length === 1 && allowedOrigins[0] === '*' && allowCredentials) {
    console.warn('CORS_ORIGIN is "*", but CORS_ALLOW_CREDENTIALS=true. Disabling credentials for safety.');
    allowCredentials = false;
}
const corsOptions = {
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.length === 1 && allowedOrigins[0] === '*') return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
        return callback(new Error('CORS policy: This origin is not allowed'), false);
    },
    credentials: allowCredentials,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
    exposedHeaders: ['Authorization'],
    optionsSuccessStatus: 204,
};
app.use(cors(corsOptions));

// --------------------
// Connect to DB
// --------------------
dbConnect();

// --------------------
// Defensive route mounting helper
// --------------------
function safeRequire(path) {
    try {
        const mod = require(path);
        const info = {
            path,
            type: typeof mod,
            isFunction: typeof mod === 'function',
            hasStack: !!(mod && mod.stack && Array.isArray(mod.stack)),
            keys: mod && typeof mod === 'object' ? Object.keys(mod) : undefined,
        };
        console.log('Loaded', path, JSON.stringify(info));
        return { ok: true, mod, info };
    } catch (err) {
        console.error(`Failed to require("${path}"):`, err && err.message ? err.message : err);
        return { ok: false, error: err };
    }
}

function mountIfRouter(urlPath, required) {
    if (!required.ok) {
        console.error(`Skipping mount for ${urlPath} because module failed to load.`);
        return;
    }
    const mod = required.mod;

    // Common checks for express router/middleware:
    // - a function (express Router is callable)
    // - or has .stack array (Router exposes internal stack)
    const looksLikeRouter = (typeof mod === 'function') || (mod && Array.isArray(mod.stack));
    if (looksLikeRouter) {
        app.use(urlPath, mod);
        console.log(`Mounted router at ${urlPath}`);
        return;
    }

    // Another common pattern: module exports object with default or router property
    if (mod && mod.default) {
        const d = mod.default;
        if (typeof d === 'function' || (d && Array.isArray(d.stack))) {
            app.use(urlPath, d);
            console.log(`Mounted default export router at ${urlPath}`);
            return;
        }
    }
    if (mod && mod.router) {
        const r = mod.router;
        if (typeof r === 'function' || (r && Array.isArray(r.stack))) {
            app.use(urlPath, r);
            console.log(`Mounted .router property at ${urlPath}`);
            return;
        }
    }

    console.error(`Module at ${required.info ? required.info.path : urlPath} does not appear to be an Express router or middleware.`);
    console.error('Module inspection:', required.info);
    console.error('Please ensure the file exports `module.exports = router;` where `router = express.Router()`.');
}

// --------------------
// Load and mount your routes safely (will log details)
// --------------------
const authReq = safeRequire('./routes/auth');
mountIfRouter('/api', authReq);

const habitsReq = safeRequire('./routes/habits');
mountIfRouter('/api/habits', habitsReq);

const entriesReq = safeRequire('./routes/entries');
mountIfRouter('/api/entries', entriesReq);

// Root
app.get('/', (req, res) => res.json({ ok: true, msg: 'Daily Tracker API' }));

// Error handler (load defensively)
const errReq = safeRequire('./middleware/errorHandler');
if (errReq.ok && (typeof errReq.mod === 'function')) {
    app.use(errReq.mod);
    console.log('Error handler mounted');
} else {
    console.warn('Error handler not mounted - falling back to simple handler');
    // Simple fallback error handler
    app.use((err, req, res, next) => {
        console.error('ERROR (fallback):', err && err.stack ? err.stack : err);
        res.status(err && err.status ? err.status : 500).json({ error: err && err.message ? err.message : 'Internal Server Error' });
    });
}

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
    console.log(`CORS origins: ${rawOrigins}`);
    console.log(`CORS allow credentials: ${allowCredentials}`);
});

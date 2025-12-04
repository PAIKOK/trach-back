// middleware/errorHandler.js
// Centralized error handling middleware for express.

module.exports = function (err, req, res, next) {
    // log full stack to server console for debugging
    console.error('Unhandled error:', err && err.stack ? err.stack : err);

    const status = err && (err.statusCode || err.status) ? err.statusCode || err.status : 500;

    const body = {
        error: err && err.message ? err.message : 'Internal Server Error',
    };

    // optional structured details (used by some route validations)
    if (err && err.details) body.details = err.details;

    res.status(status).json(body);
};

// utils/validators.js
// Small input validation helpers used across routes.

function isNonEmptyString(val) {
    return typeof val === 'string' && val.trim().length > 0;
}

function toUTCDateMidnight(dateInput) {
    // Accept Date or string parseable by Date
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return null;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

module.exports = {
    isNonEmptyString,
    toUTCDateMidnight,
};

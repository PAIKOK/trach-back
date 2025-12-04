const mongoose = require('mongoose');

const dbConnect = async () => {
    const uri = process.env.MONGO_URI;
    if (!uri) {
        console.error('MONGO_URI not set in .env');
        process.exit(1);
    }
    try {
        await mongoose.connect(uri); // 🚀 no legacy options
        console.log('✅ MongoDB connected');
    } catch (err) {
        console.error('❌ MongoDB connection error:', err.message || err);
        process.exit(1);
    }
};

module.exports = dbConnect;

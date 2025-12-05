const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
// In development allow all origins (makes testing from Expo devices easier).
// In production, limit origins as needed via env or config.
if (process.env.NODE_ENV === 'production') {
  app.use(cors({
    origin: ['http://localhost:19006', 'http://localhost:3000', 'http://127.0.0.1:19006'],
    credentials: true
  }));
} else {
  app.use(cors({ origin: true, credentials: true }));
}
app.use(express.json());

// Database Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://azatabdykalli_db_user:75hi5dAVuLvzaY1X@cu.zh6v0xd.mongodb.net/?appName=cu')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/loyalty', require('./routes/loyaltyRoutes'));
app.use('/api/locations', require('./routes/locationRoutes'));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET is not set. Using insecure default for development. Set JWT_SECRET in .env for production.');
}

// Bind to 0.0.0.0 so devices on LAN can reach the server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
});

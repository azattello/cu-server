const mongoose = require('mongoose');

const LocationSchema = new mongoose.Schema({
  title: { type: String, required: true },
  address: { type: String, required: true },
  city: { type: String, default: 'Алматы' },
  coord: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  },
  phone: { type: String },
  openingHours: { type: String },
  description: { type: String },
  type: { type: String, enum: ['store', 'cafe', 'kiosk'], default: 'store' },
  reviews: [
    {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      name: String,
      rating: { type: Number, min: 1, max: 5 },
      text: String,
      createdAt: { type: Date, default: Date.now }
    }
  ],
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Location', LocationSchema);

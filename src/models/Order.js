const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  items: [{
    productId: mongoose.Schema.Types.ObjectId,
    name: String,
    price: Number,
    quantity: Number,
    total: Number
  }],
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  // Applied bonuses and discount (if user used bonuses to pay part of order)
  appliedBonuses: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  deliveryAddress: String,
  deliveryDate: Date,
  paymentMethod: {
    type: String,
    enum: ['card', 'cash', 'transfer'],
    required: true
  },
  notes: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);

const express = require('express');
const Order = require('../models/Order');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Получить заказы пользователя
router.get('/my-orders', auth, async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Получить один заказ
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    // Проверить, что заказ принадлежит пользователю
    if (order.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Создать заказ
router.post('/', auth, async (req, res) => {
  try {
    const { items, totalAmount, deliveryAddress, paymentMethod, appliedBonuses = 0, discountAmount = 0 } = req.body;

    if (!items || !items.length || typeof totalAmount === 'undefined' || !deliveryAddress || !paymentMethod) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const order = new Order({
      userId: req.userId,
      items,
      totalAmount,
      appliedBonuses,
      discountAmount,
      deliveryAddress,
      paymentMethod,
      status: 'pending'
    });

    await order.save();
    // After saving order, calculate earned bonuses and apply to user loyalty
    let responseLoyalty = null;
    let earnedForResponse = totalAmount ? Math.floor(Number(totalAmount) / 100) : 0;
    try {
      const earned = earnedForResponse; // 1 bonus per 100 ₸
      if (earned > 0) {
        const user = await User.findById(req.userId);
        if (user) {
          user.loyalty = user.loyalty || {};
          user.loyalty.currentBonuses = (user.loyalty.currentBonuses || 0) + earned;
          user.loyalty.totalBonusesEarned = (user.loyalty.totalBonusesEarned || 0) + earned;
          user.loyalty.transactions = user.loyalty.transactions || [];
          user.loyalty.transactions.unshift({ type: 'earn', amount: earned, description: `Accrual for order ${order._id}`, orderId: order._id });
          await user.save();
          responseLoyalty = user.loyalty;
        }
      }
    } catch (err) {
      // non-fatal: order created but loyalty update failed
      console.warn('Loyalty update failed for order', order._id, err.message);
    }

    res.status(201).json({ order, earned: earnedForResponse, loyalty: responseLoyalty });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Обновить статус заказа (админ)
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json(order);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');

// Get loyalty summary for current user
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('loyalty');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user.loyalty || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Earn bonuses (either pass amount in currency or bonuses directly)
router.post('/earn', auth, async (req, res) => {
  try {
    const { amount, bonuses, description, orderId } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const earned = bonuses && Number.isInteger(bonuses) ? bonuses : (amount ? Math.floor(amount / 100) : 0);
    if (!earned || earned <= 0) return res.status(400).json({ error: 'Invalid amount/bonuses' });

    user.loyalty.currentBonuses = (user.loyalty.currentBonuses || 0) + earned;
    user.loyalty.totalBonusesEarned = (user.loyalty.totalBonusesEarned || 0) + earned;
    user.loyalty.transactions = user.loyalty.transactions || [];
    user.loyalty.transactions.unshift({ type: 'earn', amount: earned, description: description || 'Accrual', orderId });

    await user.save();
    res.json({ message: 'Bonuses added', loyalty: user.loyalty });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Spend bonuses
router.post('/spend', auth, async (req, res) => {
  try {
    const { bonuses, description, orderId } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!bonuses || bonuses <= 0) return res.status(400).json({ error: 'Invalid bonuses amount' });
    if ((user.loyalty.currentBonuses || 0) < bonuses) return res.status(400).json({ error: 'Not enough bonuses' });

    user.loyalty.currentBonuses -= bonuses;
    user.loyalty.bonusesSpent = (user.loyalty.bonusesSpent || 0) + bonuses;
    user.loyalty.transactions = user.loyalty.transactions || [];
    user.loyalty.transactions.unshift({ type: 'spend', amount: bonuses, description: description || 'Spend', orderId });

    await user.save();
    res.json({ message: 'Bonuses spent', loyalty: user.loyalty });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get transactions (paginated optional)
router.get('/transactions', auth, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const user = await User.findById(req.userId).select('loyalty');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const tx = user.loyalty.transactions || [];
    const start = (page - 1) * limit;
    const paged = tx.slice(start, start + Number(limit));
    res.json({ total: tx.length, page: Number(page), limit: Number(limit), transactions: paged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

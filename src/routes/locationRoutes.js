const express = require('express');
const router = express.Router();
const Location = require('../models/Location');

// Sample fallback locations (used if DB is empty)
const sampleLocations = [
  { id: '1', title: 'CU Магазин — Аксай 2', address: 'Мкрн. «Аксай-2» д 29, Алматы', city: 'Алматы', coord: { latitude: 43.2565, longitude: 76.9286 }, openingHours: '08:00 - 22:00' },
  { id: '2', title: 'CU Магазин — Абая 45', address: 'ул. Абая, 45, Алматы', city: 'Алматы', coord: { latitude: 43.2389, longitude: 76.8898 }, openingHours: '08:00 - 22:00' },
  { id: '3', title: 'CU Магазин — Толе Би 10', address: 'ул. Толе би, 10, Алматы', city: 'Алматы', coord: { latitude: 43.2210, longitude: 76.8512 }, openingHours: '09:00 - 21:00' },
  { id: '4', title: 'CU Магазин — Жамбыла 5', address: 'ул. Жамбыла, 5, Алматы', city: 'Алматы', coord: { latitude: 43.2560, longitude: 76.9450 }, openingHours: '08:00 - 22:00' }
];

// GET / - list locations
router.get('/', async (req, res) => {
  try {
    const locations = await Location.find({ isActive: true }).lean();
    if (!locations || locations.length === 0) {
      // return sample list as fallback
      return res.json({ locations: sampleLocations });
    }
    return res.json({ locations });
  } catch (err) {
    console.error('Location list error', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /:id - location detail
router.get('/:id', async (req, res) => {
  try {
    const loc = await Location.findById(req.params.id).populate('reviews.userId', 'username firstName lastName');
    if (!loc) return res.status(404).json({ error: 'Location not found' });
    res.json(loc);
  } catch (err) {
    console.error('Location detail error', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /:id/reviews - add review to location (requires auth)
const auth = require('../middleware/auth');
router.post('/:id/reviews', auth, async (req, res) => {
  try {
    const { rating, text } = req.body;
    if (!rating) return res.status(400).json({ error: 'Rating is required' });
    const loc = await Location.findById(req.params.id);
    if (!loc) return res.status(404).json({ error: 'Location not found' });
    const review = {
      userId: req.userId,
      name: req.body.name || undefined,
      rating: Number(rating),
      text: text || '',
    };
    loc.reviews = loc.reviews || [];
    loc.reviews.push(review);
    await loc.save();
    res.status(201).json({ message: 'Review added', review });
  } catch (err) {
    console.error('Add review error', err);
    res.status(500).json({ error: err.message });
  }
});

// Optionally: POST / create location (admin)
router.post('/', async (req, res) => {
  try {
    const payload = req.body;
    const loc = new Location(payload);
    await loc.save();
    res.status(201).json(loc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;

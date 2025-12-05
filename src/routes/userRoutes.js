const express = require('express');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const Joi = require('joi');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Получить профиль
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Обновить профиль
router.put('/profile', auth, async (req, res) => {
  try {
    const { username, phone, address, avatar } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { username, phone, address, avatar },
      { new: true, runValidators: true }
    );
    res.json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Изменить пароль
router.post('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'All fields required' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const user = await User.findById(req.userId).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отправить код для включения 2FA на email
router.post('/2fa/send-code', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('+email');
    if (!user || !user.email) return res.status(400).json({ error: 'Email not set for user' });

    // Generate 4-digit code
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const hashed = await bcrypt.hash(code, 10);
    user.twoFactorCode = hashed;
    user.twoFactorExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    // Try send mail if configured
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: 'Two-factor authentication code',
        text: `Ваш код для двухфакторной аутентификации: ${code}. Он действителен 15 минут.`
      });

      return res.json({ message: '2FA code sent to email' });
    }

    // dev fallback
    console.log(`2FA code for ${user.email}: ${code}`);
    return res.json({ message: '2FA code generated', code: process.env.NODE_ENV === 'production' ? undefined : code });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Включить 2FA (подтверждение кода)
router.post('/2fa/enable', auth, async (req, res) => {
  try {
    const schema = Joi.object({ code: Joi.string().required() });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { code } = value;
    const user = await User.findById(req.userId).select('+twoFactorCode +twoFactorExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.twoFactorCode || !user.twoFactorExpires) return res.status(400).json({ error: 'No 2FA request found' });
    const isMatch = await bcrypt.compare(code, user.twoFactorCode);
    if (!isMatch) return res.status(400).json({ error: 'Invalid 2FA code' });
    if (new Date() > new Date(user.twoFactorExpires)) return res.status(400).json({ error: '2FA code expired' });

    user.twoFactorEnabled = true;
    user.twoFactorCode = undefined;
    user.twoFactorExpires = undefined;
    await user.save();

    res.json({ message: 'Two-factor authentication enabled' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Отключить 2FA (требуется текущий пароль)
router.post('/2fa/disable', auth, async (req, res) => {
  try {
    const schema = Joi.object({ currentPassword: Joi.string().required() });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { currentPassword } = value;
    const user = await User.findById(req.userId).select('+password');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ok = await user.comparePassword(currentPassword);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });

    user.twoFactorEnabled = false;
    user.twoFactorCode = undefined;
    user.twoFactorExpires = undefined;
    await user.save();

    res.json({ message: 'Two-factor authentication disabled' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Favorites endpoints
// GET /favorites - list user's favorite products (populated)
router.get('/favorites', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate('favorites.productId');
    if (!user) return res.status(404).json({ error: 'User not found' });
    const favs = (user.favorites || []).map(f => ({ product: f.productId, addedAt: f.addedAt }));
    res.json({ favorites: favs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /favorites - add favorite product { productId }
router.post('/favorites', auth, async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ error: 'productId required' });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.favorites = user.favorites || [];
    if (!user.favorites.find(f => String(f.productId) === String(productId))) {
      user.favorites.push({ productId });
      await user.save();
    }
    res.status(201).json({ message: 'Added to favorites' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /favorites/:productId - remove favorite
router.delete('/favorites/:productId', auth, async (req, res) => {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.favorites = (user.favorites || []).filter(f => String(f.productId) !== String(productId));
    await user.save();
    res.json({ message: 'Removed from favorites' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /favorites/ids - return array of favorite product ids
router.get('/favorites/ids', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const ids = (user.favorites || []).map(f => String(f.productId));
    res.json({ ids });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Location favorites (stores) ---
// GET /favorites/locations - list user's favorite locations (populated)
router.get('/favorites/locations', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate('favoriteLocations.locationId');
    if (!user) return res.status(404).json({ error: 'User not found' });
    const favs = (user.favoriteLocations || []).map(f => ({ location: f.locationId, addedAt: f.addedAt }));
    res.json({ favorites: favs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /favorites/locations - add favorite location { locationId }
router.post('/favorites/locations', auth, async (req, res) => {
  try {
    const { locationId } = req.body;
    if (!locationId) return res.status(400).json({ error: 'locationId required' });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.favoriteLocations = user.favoriteLocations || [];
    if (!user.favoriteLocations.find(f => String(f.locationId) === String(locationId))) {
      user.favoriteLocations.push({ locationId });
      await user.save();
    }
    res.status(201).json({ message: 'Added location to favorites' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /favorites/locations/:locationId - remove favorite location
router.delete('/favorites/locations/:locationId', auth, async (req, res) => {
  try {
    const { locationId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.favoriteLocations = (user.favoriteLocations || []).filter(f => String(f.locationId) !== String(locationId));
    await user.save();
    res.json({ message: 'Removed location from favorites' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /favorites/locations/ids - return array of favorite location ids
router.get('/favorites/locations/ids', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const ids = (user.favoriteLocations || []).map(f => String(f.locationId));
    res.json({ ids });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;


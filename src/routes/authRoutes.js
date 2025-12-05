const express = require('express');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Регистрация
router.post('/register', async (req, res) => {
  try {
    // Validation
    const schema = Joi.object({
      phoneNumber: Joi.string().required(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      confirmPassword: Joi.any().valid(Joi.ref('password')).required(),
      firstName: Joi.string().required(),
      lastName: Joi.string().required(),
      birthDay: Joi.number().integer().min(1).max(31).optional().allow('', null),
      birthMonth: Joi.number().integer().min(1).max(12).optional().allow('', null),
      birthYear: Joi.number().integer().min(1900).max(new Date().getFullYear()).optional().allow('', null),
      gender: Joi.string().valid('male','female','other').optional().allow('', null),
      agreements: Joi.object({
        loyalty: Joi.boolean().optional(),
        personalData: Joi.boolean().required(),
        email: Joi.boolean().optional(),
        sms: Joi.boolean().optional(),
        whatsapp: Joi.boolean().optional()
      }).required()
    });

    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const {
      phoneNumber,
      email,
      password,
      firstName,
      lastName,
      birthDay,
      birthMonth,
      birthYear,
      gender,
      agreements
    } = value;

    // Normalize phone (remove non-digits, convert common formats to +7...)
    const normalizePhone = (input) => {
      if (!input) return input;
      let digits = input.replace(/\D/g, '');
      if (digits.length === 11 && digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (digits.length === 10) digits = '7' + digits; // assume missing country code
      if (!digits.startsWith('+')) digits = '+' + digits;
      return digits;
    };

    const normalizedPhone = normalizePhone(phoneNumber);

    // Ensure personal data consent is true
    if (!agreements || agreements.personalData !== true) {
      return res.status(400).json({ error: 'Personal data consent is required' });
    }

    // Проверка существования пользователя по телефону или email
    let existing = await User.findOne({ $or: [{ phone: normalizedPhone }, { email }] });
    if (existing) {
      return res.status(400).json({ error: 'User with this phone or email already exists' });
    }

    // Compose birthDate if possible
    let birthDate = null;
    if (birthDay && birthMonth && birthYear) {
      const day = parseInt(birthDay, 10);
      const month = parseInt(birthMonth, 10) - 1; // JS months 0-11
      const year = parseInt(birthYear, 10);
      if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        birthDate = new Date(year, month, day);
      }
    }

    // Создание username автоматически как phone если не задан
    const username = `user_${normalizedPhone.replace(/\D/g, '').slice(-8)}`;

    // Создание пользователя (email сохраняем)
    const user = new User({
      username,
      email,
      password,
      phone: normalizedPhone,
      firstName,
      lastName,
      birthDate,
      gender,
      agreements: {
        loyalty: !!(agreements && agreements.loyalty),
        personalData: !!(agreements && agreements.personalData),
        email: !!(agreements && agreements.email),
        sms: !!(agreements && agreements.sms),
        whatsapp: !!(agreements && agreements.whatsapp)
      },
    });

    await user.save();

    // Генерация токена
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        username: user.username,
        phone: user.phone,
        firstName: user.firstName,
        lastName: user.lastName,
        birthDate: user.birthDate,
        gender: user.gender,
        agreements: user.agreements
      }
    });
  } catch (error) {
    // Handle duplicate key error for unique fields
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Duplicate field value', details: error.keyValue });
    }
    res.status(500).json({ error: error.message });
  }
});

// SMS verification endpoints removed (disabled)

// Rate limiters
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 6, message: 'Too many login attempts, try again later' });
const forgotLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many requests, try again later' });
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 6, message: 'Too many requests, try again later' });

// Логин по телефону
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const schema = Joi.object({ phone: Joi.string().required(), password: Joi.string().required() });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    let { phone, password } = value;
    // Normalize phone same as in registration
    const normalizePhone = (input) => {
      if (!input) return input;
      let digits = input.replace(/\D/g, '');
      if (digits.length === 11 && digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (digits.length === 10) digits = '7' + digits;
      if (!digits.startsWith('+')) digits = '+' + digits;
      return digits;
    };

    phone = normalizePhone(phone);

    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone and password required' });
    }

    const user = await User.findOne({ phone }).select('+password');
    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        phone: user.phone,
        email: user.email,
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Forgot password: generate 4-digit code and send to user's email
router.post('/forgot-password', async (req, res) => {
  try {
    const schema = Joi.object({ email: Joi.string().email().required() });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { email } = value;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Generate 4-digit code
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const hashed = await bcrypt.hash(code, 10);
    user.passwordResetCode = hashed;
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save();

    // Try to send email if SMTP configured
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: 'Password reset code',
        text: `Ваш код для сброса пароля: ${code}. Он действителен 15 минут.`
      });

      return res.json({ message: 'Reset code sent to email' });
    }

    // If no SMTP configured, return code in response only in development
    console.log(`Password reset code for ${user.email}: ${code}`);
    return res.json({ message: 'Reset code generated', code: process.env.NODE_ENV === 'production' ? undefined : code });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reset password using code
router.post('/reset-password', resetLimiter, async (req, res) => {
  try {
    const schema = Joi.object({ email: Joi.string().email().required(), code: Joi.string().required(), password: Joi.string().min(6).required(), confirmPassword: Joi.any().valid(Joi.ref('password')).required() });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { email, code, password } = value;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordResetCode +passwordResetExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.passwordResetCode || !user.passwordResetExpires) {
      return res.status(400).json({ error: 'No reset request found' });
    }

    const isCodeMatch = await bcrypt.compare(code, user.passwordResetCode);
    if (!isCodeMatch) {
      return res.status(400).json({ error: 'Invalid reset code' });
    }

    if (new Date() > new Date(user.passwordResetExpires)) {
      return res.status(400).json({ error: 'Reset code expired' });
    }

    // Update password and clear reset fields
    user.password = password;
    user.passwordResetCode = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    return res.json({ message: 'Password reset successful', token });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Проверка токена
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password -passwordResetCode -passwordResetExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      id: user._id,
      username: user.username,
      phone: user.phone,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      agreements: user.agreements,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Resend email verification code (accepts phone or email)
router.post('/resend-verification', async (req, res) => {
  try {
    const { phone, email } = req.body || {};
    if (!phone && !email) return res.status(400).json({ error: 'phone or email required' });

    // find by phone or email
    const query = {};
    if (phone) query.phone = phone;
    if (email) query.email = email.toLowerCase();

    const user = await User.findOne(query);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // generate 6-digit code for email verification (or 4-digit if you prefer)
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const hashed = await bcrypt.hash(code, 10);
    user.emailVerificationCode = hashed;
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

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
        subject: 'Email verification code',
        text: `Ваш код подтверждения e-mail: ${code}. Он действителен 15 минут.`
      });

      return res.json({ message: 'Verification code sent to email' });
    }

    console.log(`Email verification code for ${user.email}: ${code}`);
    return res.json({ message: 'Verification code generated', code: process.env.NODE_ENV === 'production' ? undefined : code });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Confirm email with code (accepts phone or email)
router.post('/confirm-email', async (req, res) => {
  try {
    const { phone, email, code } = req.body || {};
    if (!code || (!phone && !email)) return res.status(400).json({ error: 'code and phone or email required' });

    const query = {};
    if (phone) query.phone = phone;
    if (email) query.email = email.toLowerCase();

    const user = await User.findOne(query).select('+emailVerificationCode +emailVerificationExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.emailVerificationCode || !user.emailVerificationExpires) return res.status(400).json({ error: 'No verification request found' });

    const isMatch = await bcrypt.compare(code, user.emailVerificationCode);
    if (!isMatch) return res.status(400).json({ error: 'Invalid verification code' });
    if (new Date() > new Date(user.emailVerificationExpires)) return res.status(400).json({ error: 'Verification code expired' });

    user.emailVerified = true;
    user.emailVerificationCode = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    // Optionally issue token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'your_jwt_secret', { expiresIn: process.env.JWT_EXPIRE || '7d' });

    return res.json({ message: 'Email verified', token });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

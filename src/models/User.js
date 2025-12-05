const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // username and email are optional because registration can be by phone
  username: {
    type: String,
    required: false,
    unique: true,
    trim: true,
    minlength: 3
  },
  email: {
    type: String,
    required: false,
    unique: true,
    lowercase: true,
    match: /.+\@.+\..+/
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
    select: false // Не отправлять пароль в ответе по умолчанию
  },
  // Phone number is primary identifier for mobile registrations
  phone: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },

  // Personal profile fields
  firstName: { type: String },
  lastName: { type: String },
  birthDate: { type: Date },
  gender: { type: String, enum: ['male', 'female', 'other'], default: 'other' },

  // Agreements / consents
  agreements: {
    loyalty: { type: Boolean, default: false },
    personalData: { type: Boolean, default: false },
    email: { type: Boolean, default: false },
    sms: { type: Boolean, default: false },
    whatsapp: { type: Boolean, default: false }
  },

  // Поля для сброса пароля (код отправляется на email)
  passwordResetCode: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },

  // Email verification
  emailVerified: { type: Boolean, default: false },
  emailVerificationCode: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },

  // Two-factor auth (email codes)
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorCode: { type: String, select: false },
  twoFactorExpires: { type: Date, select: false },

  // Loyalty fields
  loyalty: {
    currentBonuses: { type: Number, default: 0 },
    totalBonusesEarned: { type: Number, default: 0 },
    bonusesSpent: { type: Number, default: 0 },
    transactions: [
      {
        type: {
          type: String,
          enum: ['earn', 'spend'],
        },
        amount: Number,
        description: String,
        orderId: String,
        date: { type: Date, default: Date.now }
      }
    ]
  },

  // Favorites (products)
  favorites: [
    {
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      addedAt: { type: Date, default: Date.now }
    }
  ],

  // Favorite locations (stores)
  favoriteLocations: [
    {
      locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location' },
      addedAt: { type: Date, default: Date.now }
    }
  ],

  // Verification flags removed (SMS verification disabled)

  address: String,
  avatar: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Хешировать пароль перед сохранением
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Метод для проверки пароля
userSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);

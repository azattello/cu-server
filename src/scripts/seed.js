require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Location = require('../models/Location');

const MONGODB = process.env.MONGODB_URI || 'mongodb://localhost:27017/cu-dev';

async function run() {
  await mongoose.connect(MONGODB);
  console.log('Connected to', MONGODB);

  // Seed products if empty
  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    console.log('Seeding products...');
    const products = [
      { name: 'Капучино', price: 400, description: 'Вкусный капучино', isActive: true, category: 'cakes' },
      { name: 'Латте', price: 500, description: 'Мягкий латте', isActive: true, category: 'pastries' },
      { name: 'Эспрессо', price: 300, description: 'Крепкий эспрессо', isActive: true, category: 'cookies' }
    ];
    await Product.insertMany(products);
    console.log('Products seeded');
  } else {
    console.log('Products exist:', productCount);
  }

  // Seed locations if empty
  const locCount = await Location.countDocuments();
  if (locCount === 0) {
    console.log('Seeding locations...');
    const locations = [
      { title: 'CU Магазин — Аксай 2', address: 'Мкрн. «Аксай-2» д 29, Алматы', coord: { latitude: 43.2565, longitude: 76.9286 } },
      { title: 'CU Магазин — Абая 45', address: 'ул. Абая, 45, Алматы', coord: { latitude: 43.2389, longitude: 76.8898 } }
    ];
    await Location.insertMany(locations);
    console.log('Locations seeded');
  } else {
    console.log('Locations exist:', locCount);
  }

  await mongoose.disconnect();
  console.log('Done');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

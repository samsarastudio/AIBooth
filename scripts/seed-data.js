#!/usr/bin/env node

/**
 * Seed script to add default outfits and backgrounds to the database
 * Run this after setting up the database: node scripts/seed-data.js
 */

require('dotenv').config();
const path = require('path');
const database = require('../backend/models/database');

async function seedData() {
  try {
    await database.connect();
    console.log('Database connected, seeding data...');

    // Default outfits
    const outfits = [
      {
        name: 'Casual',
        description: 'Casual everyday wear',
        prompt_template: 'Dress the character in casual, comfortable clothing suitable for everyday activities. Think jeans, t-shirts, sneakers, and relaxed styles.'
      },
      {
        name: 'Formal',
        description: 'Elegant formal attire',
        prompt_template: 'Dress the character in elegant formal attire. Think business suits, evening gowns, dress shirts, and sophisticated professional clothing.'
      },
      {
        name: 'Sporty',
        description: 'Active sportswear',
        prompt_template: 'Dress the character in active sportswear. Think athletic wear, workout clothes, sports jerseys, and comfortable athletic shoes.'
      },
      {
        name: 'Vintage',
        description: 'Retro and vintage styles',
        prompt_template: 'Dress the character in vintage and retro clothing styles. Think 1950s, 1960s, or 1970s fashion with classic cuts and period-appropriate accessories.'
      }
    ];

    // Default backgrounds
    const backgrounds = [
      {
        name: 'Beach',
        description: 'Tropical beach scene',
        prompt_template: 'Place the character on a beautiful tropical beach with white sand, clear blue water, and palm trees in the background. Bright sunlight and a serene ocean view.'
      },
      {
        name: 'City',
        description: 'Urban cityscape',
        prompt_template: 'Place the character in an urban cityscape setting. Think modern city streets, skyscrapers, urban architecture, and vibrant city life in the background.'
      },
      {
        name: 'Nature',
        description: 'Natural landscape',
        prompt_template: 'Place the character in a natural landscape setting. Think forests, mountains, meadows, or natural outdoor environments with trees and natural scenery.'
      },
      {
        name: 'Studio',
        description: 'Professional photo studio',
        prompt_template: 'Place the character in a professional photo studio setting. Clean background, professional lighting, and a polished studio environment.'
      }
    ];

    // Insert outfits
    console.log('Adding outfits...');
    for (const outfit of outfits) {
      try {
        await database.createOutfit(outfit.name, outfit.description, outfit.prompt_template);
        console.log(`  ✓ Added outfit: ${outfit.name}`);
      } catch (error) {
        console.log(`  - Outfit ${outfit.name} may already exist`);
      }
    }

    // Insert backgrounds
    console.log('Adding backgrounds...');
    for (const background of backgrounds) {
      try {
        await database.createBackground(background.name, background.description, background.prompt_template);
        console.log(`  ✓ Added background: ${background.name}`);
      } catch (error) {
        console.log(`  - Background ${background.name} may already exist`);
      }
    }

    console.log('\nSeeding complete!');
    await database.close();
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
}

seedData();

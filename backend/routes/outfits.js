const express = require('express');
const router = express.Router();
const database = require('../models/database');

// Get all outfits
router.get('/', async (req, res) => {
  try {
    const outfits = await database.getAllOutfits();
    res.json(outfits);
  } catch (error) {
    console.error('Get outfits error:', error);
    res.status(500).json({ error: 'Failed to fetch outfits' });
  }
});

// Get outfit by ID
router.get('/:id', async (req, res) => {
  try {
    const outfit = await database.getOutfitById(req.params.id);
    if (!outfit) {
      return res.status(404).json({ error: 'Outfit not found' });
    }
    res.json(outfit);
  } catch (error) {
    console.error('Get outfit error:', error);
    res.status(500).json({ error: 'Failed to fetch outfit' });
  }
});

// Create outfit
router.post('/', async (req, res) => {
  try {
    const { name, description, prompt_template, image_url } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const outfit = await database.createOutfit(name, description, prompt_template, image_url || null);
    res.status(201).json(outfit);
  } catch (error) {
    console.error('Create outfit error:', error);
    res.status(500).json({ error: 'Failed to create outfit' });
  }
});

// Update outfit
router.put('/:id', async (req, res) => {
  try {
    const { name, description, prompt_template, image_url } = req.body;
    const result = await database.updateOutfit(req.params.id, name, description, prompt_template, image_url || null);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Outfit not found' });
    }

    const outfit = await database.getOutfitById(req.params.id);
    res.json(outfit);
  } catch (error) {
    console.error('Update outfit error:', error);
    res.status(500).json({ error: 'Failed to update outfit' });
  }
});

// Delete outfit
router.delete('/:id', async (req, res) => {
  try {
    const result = await database.deleteOutfit(req.params.id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Outfit not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete outfit error:', error);
    res.status(500).json({ error: 'Failed to delete outfit' });
  }
});

module.exports = router;

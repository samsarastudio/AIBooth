const express = require('express');
const router = express.Router();
const database = require('../models/database');

// Get all backgrounds
router.get('/', async (req, res) => {
  try {
    const backgrounds = await database.getAllBackgrounds();
    res.json(backgrounds);
  } catch (error) {
    console.error('Get backgrounds error:', error);
    res.status(500).json({ error: 'Failed to fetch backgrounds' });
  }
});

// Get background by ID
router.get('/:id', async (req, res) => {
  try {
    const background = await database.getBackgroundById(req.params.id);
    if (!background) {
      return res.status(404).json({ error: 'Background not found' });
    }
    res.json(background);
  } catch (error) {
    console.error('Get background error:', error);
    res.status(500).json({ error: 'Failed to fetch background' });
  }
});

// Create background
router.post('/', async (req, res) => {
  try {
    const { name, description, prompt_template, image_url } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const background = await database.createBackground(name, description, prompt_template, image_url || null);
    res.status(201).json(background);
  } catch (error) {
    console.error('Create background error:', error);
    res.status(500).json({ error: 'Failed to create background' });
  }
});

// Update background
router.put('/:id', async (req, res) => {
  try {
    const { name, description, prompt_template, image_url } = req.body;
    const result = await database.updateBackground(req.params.id, name, description, prompt_template, image_url || null);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Background not found' });
    }

    const background = await database.getBackgroundById(req.params.id);
    res.json(background);
  } catch (error) {
    console.error('Update background error:', error);
    res.status(500).json({ error: 'Failed to update background' });
  }
});

// Delete background
router.delete('/:id', async (req, res) => {
  try {
    const result = await database.deleteBackground(req.params.id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Background not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete background error:', error);
    res.status(500).json({ error: 'Failed to delete background' });
  }
});

module.exports = router;

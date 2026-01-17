const express = require('express');
const router = express.Router();
const printService = require('../services/printService');
const path = require('path');

// Print image
router.post('/', async (req, res) => {
  try {
    const { image, printer, copies, fitToPage } = req.body;

    if (!image) {
      return res.status(400).json({ error: 'Image is required' });
    }

    // Convert relative path to absolute if needed
    let imageUrl = image;
    if (image.startsWith('/api/camera/image/')) {
      const filename = image.split('/').pop();
      const filepath = path.join(__dirname, '../uploads', filename);
      imageUrl = filepath;
    }

    const result = await printService.printImage(imageUrl, {
      printer,
      copies: copies || 1,
      fitToPage: fitToPage !== false,
    });

    res.json(result);
  } catch (error) {
    console.error('Print error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to print image',
    });
  }
});

// Get printer status
router.get('/status', async (req, res) => {
  try {
    const status = await printService.getPrinterStatus();
    res.json(status);
  } catch (error) {
    console.error('Printer status error:', error);
    res.status(500).json({ error: 'Failed to get printer status' });
  }
});

// List printers
router.get('/list', async (req, res) => {
  try {
    const printers = await printService.listPrinters();
    res.json(printers);
  } catch (error) {
    console.error('List printers error:', error);
    res.status(500).json({ error: 'Failed to list printers' });
  }
});

module.exports = router;

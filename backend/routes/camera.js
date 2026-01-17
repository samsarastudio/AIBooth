const express = require('express');
const router = express.Router();
const cameraService = require('../services/cameraService');
const path = require('path');

// Initialize camera on startup
cameraService.initialize().catch(err => {
  console.error('Camera initialization failed:', err);
});

// Capture photo endpoint
router.post('/capture', async (req, res) => {
  try {
    const result = await cameraService.capturePhoto();
    
    // Return the image as base64 or file path
    const imageUrl = `/api/camera/image/${result.filename}`;
    
    res.json({
      success: true,
      image: imageUrl,
      filename: result.filename,
      size: result.size,
    });
  } catch (error) {
    console.error('Capture error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to capture photo',
    });
  }
});

// Get camera stream (for preview)
router.get('/stream', async (req, res) => {
  try {
    const frame = await cameraService.getFrame();
    res.contentType('image/jpeg');
    res.send(frame);
  } catch (error) {
    console.error('Stream error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get camera stream',
    });
  }
});

// Serve captured images
router.get('/image/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(__dirname, '../uploads', filename);
  
  // Security: prevent directory traversal
  if (!filename.match(/^[a-zA-Z0-9_\-\.]+$/)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  res.sendFile(filepath, (err) => {
    if (err) {
      console.error('File send error:', err);
      res.status(404).json({ error: 'Image not found' });
    }
  });
});

module.exports = router;

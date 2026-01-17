const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const CAMERA_DEVICE = process.env.CAMERA_DEVICE || '/dev/video0';
const UPLOAD_DIR = path.join(__dirname, '../uploads');

// Try to load OpenCV, but make it optional for Windows development
let cv = null;
let opencvAvailable = false;
try {
  cv = require('@u4/opencv4nodejs');
  opencvAvailable = true;
  console.log('OpenCV loaded successfully');
} catch (error) {
  console.warn('OpenCV not available (this is OK for Windows development):', error.message);
  opencvAvailable = false;
}

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

class CameraService {
  constructor() {
    this.camera = null;
    this.isCapturing = false;
    this.opencvAvailable = opencvAvailable;
  }

  async initialize() {
    if (!this.opencvAvailable) {
      console.warn('Camera service not available: OpenCV is not installed. This is expected on Windows.');
      return false;
    }

    try {
      // Try to open camera (device index 0 for /dev/video0)
      // On Raspberry Pi, this is typically 0
      this.camera = new cv.VideoCapture(0);
      
      // Test if camera is accessible
      const testFrame = this.camera.read();
      if (testFrame.empty) {
        throw new Error('Camera returned empty frame');
      }

      console.log('Camera initialized successfully');
      return true;
    } catch (error) {
      console.error('Camera initialization error:', error);
      // Try alternative: direct device path
      try {
        this.camera = new cv.VideoCapture(CAMERA_DEVICE);
        const testFrame = this.camera.read();
        if (testFrame.empty) {
          throw new Error('Camera returned empty frame');
        }
        console.log('Camera initialized with device path');
        return true;
      } catch (err) {
        console.error('Alternative camera initialization failed:', err);
        return false;
      }
    }
  }

  async capturePhoto() {
    if (!this.opencvAvailable) {
      throw new Error('Camera not available: OpenCV is not installed. Install @u4/opencv4nodejs for camera support.');
    }

    if (!this.camera) {
      await this.initialize();
    }

    if (!this.camera) {
      throw new Error('Camera not available');
    }

    if (this.isCapturing) {
      throw new Error('Camera is already capturing');
    }

    this.isCapturing = true;

    try {
      // Read frame from camera
      const frame = this.camera.read();
      
      if (frame.empty) {
        throw new Error('Failed to capture frame');
      }

      // Generate filename
      const timestamp = Date.now();
      const filename = `capture_${timestamp}.jpg`;
      const filepath = path.join(UPLOAD_DIR, filename);

      // Resize image if too large (max 1920x1080)
      let processedFrame = frame;
      const maxWidth = 1920;
      const maxHeight = 1080;
      
      if (frame.cols > maxWidth || frame.rows > maxHeight) {
        const scale = Math.min(maxWidth / frame.cols, maxHeight / frame.rows);
        const newWidth = Math.floor(frame.cols * scale);
        const newHeight = Math.floor(frame.rows * scale);
        processedFrame = frame.resize(newWidth, newHeight);
      }

      // Compress and save as JPEG
      const jpegBuffer = cv.imencode('.jpg', processedFrame, [cv.IMWRITE_JPEG_QUALITY, 85]);
      fs.writeFileSync(filepath, jpegBuffer);

      console.log(`Photo captured: ${filename}`);
      return {
        filename,
        filepath,
        size: fs.statSync(filepath).size,
      };
    } catch (error) {
      console.error('Capture error:', error);
      throw error;
    } finally {
      this.isCapturing = false;
    }
  }

  async getFrame() {
    if (!this.opencvAvailable) {
      throw new Error('Camera not available: OpenCV is not installed. Install @u4/opencv4nodejs for camera support.');
    }

    if (!this.camera) {
      await this.initialize();
    }

    if (!this.camera) {
      throw new Error('Camera not available');
    }

    const frame = this.camera.read();
    
    if (frame.empty) {
      throw new Error('Failed to read frame');
    }

    // Resize for preview (smaller size)
    const previewFrame = frame.resize(640, 480);
    const jpegBuffer = cv.imencode('.jpg', previewFrame, [cv.IMWRITE_JPEG_QUALITY, 70]);
    
    return jpegBuffer;
  }

  release() {
    if (this.camera) {
      this.camera.release();
      this.camera = null;
    }
  }
}

module.exports = new CameraService();

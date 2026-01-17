// Load configuration from config.json file
// This must be done before any other imports that use process.env
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load .env file first (for other environment variables)
const envPath = path.join(__dirname, '..', '.env');
dotenv.config({ path: envPath });

// Load config.json from project root (one level up from backend directory)
const configPath = path.join(__dirname, '..', 'config.json');
if (fs.existsSync(configPath)) {
  try {
    const configContent = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(configContent);
    
    // Load Comfy Cloud settings from config.json
    if (config.comfyCloud) {
      if (config.comfyCloud.apiKey) {
        process.env.COMFY_CLOUD_API_KEY = config.comfyCloud.apiKey;
        console.log(`✅ COMFY_CLOUD_API_KEY loaded from config.json (${config.comfyCloud.apiKey.substring(0, 4)}...${config.comfyCloud.apiKey.substring(config.comfyCloud.apiKey.length - 4)})`);
      }
      if (config.comfyCloud.baseUrl) {
        process.env.COMFY_CLOUD_BASE_URL = config.comfyCloud.baseUrl;
        console.log(`✅ COMFY_CLOUD_BASE_URL loaded from config.json: ${config.comfyCloud.baseUrl}`);
      }
    }
  } catch (error) {
    console.warn('Warning: Failed to load config.json:', error.message);
  }
} else {
  console.log('ℹ️  config.json not found. API key can be configured via admin panel.');
}

// Check if API key is set (from either config.json or .env)
if (!process.env.COMFY_CLOUD_API_KEY) {
  console.warn('⚠️  COMFY_CLOUD_API_KEY not set. Please configure it in the admin panel.');
}

const express = require('express');
const cors = require('cors');
const database = require('./models/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.use('/api/camera', require('./routes/camera'));
app.use('/api/outfits', require('./routes/outfits'));
app.use('/api/backgrounds', require('./routes/backgrounds'));
app.use('/api/generation', require('./routes/generation'));
app.use('/api/print', require('./routes/print'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/upload', require('./routes/upload'));

// Serve static files from React build in production
if (process.env.NODE_ENV === 'production') {
  const buildPath = path.join(__dirname, '../frontend/build');
  app.use(express.static(buildPath));
  
  // Serve React app for all non-API routes
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(buildPath, 'index.html'));
    }
  });
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Initialize database and start server
async function startServer() {
  try {
    await database.connect();
    console.log('Database connected');

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      if (process.env.NODE_ENV === 'production') {
        console.log('Serving React app from frontend/build');
      }
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await database.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await database.close();
  process.exit(0);
});

startServer();

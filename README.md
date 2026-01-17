# AI Photo Studio

A portable AI photo studio system for Raspberry Pi 5 with OBS camera integration, featuring Comfy Cloud API for AI-powered image generation.

## Features

- Touch-screen optimized web interface
- Fantasy abstract animated attract screen
- Style selection (outfits and backgrounds)
- Camera capture with OBS camera
- AI image generation via Comfy Cloud API
- Automatic printing on confirmation
- Admin interface for managing prompts and styles

## Project Structure

```
AIStudio/
├── backend/              # Node.js/Express backend
├── frontend/             # React frontend
├── database/             # SQLite database
├── scripts/              # Installation and startup scripts
└── api_nano_banana_pro.json  # Comfy workflow template
```

## Prerequisites

### Raspberry Pi 5

- Raspberry Pi OS (64-bit)
- Node.js 18+ LTS (ARM64)
- System dependencies (see installation script)

### Development Machine (for building frontend)

- Node.js 18+
- npm or yarn

## Installation

### 1. Build Frontend (on development machine)

```bash
cd frontend
npm install
npm run build
```

This creates the `frontend/build` directory with production-ready static files.

### 2. Deploy to Raspberry Pi

Copy the entire project folder to your Raspberry Pi.

### 3. Install System Dependencies (on Pi)

```bash
sudo apt-get update
sudo apt-get install -y nodejs npm libopencv-dev python3-opencv cups
```

### 4. Install Backend Dependencies (on Pi)

```bash
cd backend
npm install
```

### 5. Configure Environment

Copy `.env.example` to `.env` and update with your settings:

```bash
cp .env.example .env
nano .env
```

### 6. Set Camera Permissions

```bash
sudo usermod -a -G video $USER
```

Log out and back in for permissions to take effect.

### 7. Seed Default Data (Optional)

Add default outfits and backgrounds to the database:

```bash
node scripts/seed-data.js
```

### 8. Start Application

```bash
cd backend
npm start
```

Or use PM2 for process management:

```bash
npm install -g pm2
pm2 start server.js --name aistudio
pm2 save
pm2 startup
```

## Kiosk Mode Setup

To run in full-screen kiosk mode on boot:

1. Install Chromium:
```bash
sudo apt-get install chromium-browser
```

2. Create autostart script (see `scripts/` directory)

3. Configure to auto-start on boot

## Development

### Backend Development

```bash
cd backend
npm run dev
```

### Frontend Development

```bash
cd frontend
npm run dev
```

Frontend dev server runs on port 3001 and proxies API requests to backend on port 3000.

## API Endpoints

### Public Endpoints

- `GET /api/outfits` - List all outfits
- `GET /api/backgrounds` - List all backgrounds
- `POST /api/camera/capture` - Capture photo
- `GET /api/camera/stream` - Get camera preview stream
- `POST /api/generation/generate` - Generate image
- `GET /api/generation/status/:jobId` - Check generation status
- `POST /api/print` - Print image

### Admin Endpoints

- `GET /api/prompts` - List all prompts
- `POST /api/prompts` - Create prompt
- `PUT /api/prompts/:id` - Update prompt
- `DELETE /api/prompts/:id` - Delete prompt
- `POST /api/outfits` - Create outfit
- `PUT /api/outfits/:id` - Update outfit
- `DELETE /api/outfits/:id` - Delete outfit
- `POST /api/backgrounds` - Create background
- `PUT /api/backgrounds/:id` - Update background
- `DELETE /api/backgrounds/:id` - Delete background

## Adding Custom Styles

You can add outfits and backgrounds via the API or by running the seed script:

```bash
# Using curl
curl -X POST http://localhost:3000/api/outfits \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Your Outfit Name",
    "description": "Description",
    "prompt_template": "Detailed prompt for the outfit style"
  }'
```

See `scripts/seed-data.js` for examples.

## License

MIT
"# AIBooth" 

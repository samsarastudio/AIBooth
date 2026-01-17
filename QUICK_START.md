# AI Photo Studio - Quick Start Guide

## 🚀 Quick Setup (5 Steps)

### Step 1: Build Frontend (Development Machine)
```bash
cd frontend
npm install
npm run build
```
This creates `frontend/build/` with production files.

### Step 2: Copy to Raspberry Pi
Copy the entire `AIStudio` folder to your Raspberry Pi.

### Step 3: Install on Pi
```bash
cd AIStudio
chmod +x scripts/install.sh
./scripts/install.sh
```

Or manually:
```bash
sudo apt-get update
sudo apt-get install -y nodejs npm libopencv-dev python3-opencv cups
cd backend
npm install
sudo usermod -a -G video $USER
# Log out and back in
```

### Step 4: Configure
Create `.env` file in project root:
```bash
COMFY_CLOUD_API_KEY=your-api-key-here
COMFY_CLOUD_BASE_URL=https://cloud.comfy.org
PORT=3000
NODE_ENV=production
CAMERA_DEVICE=/dev/video0
DB_PATH=./database/studio.db
PRINTER_NAME=default
```

### Step 5: Seed Data & Start
```bash
# Add default outfits and backgrounds
node scripts/seed-data.js

# Start server
cd backend
npm start
```

## 🌐 Access

Open browser to: `http://localhost:3000` or `http://<pi-ip>:3000`

## 📱 Kiosk Mode

To run in full-screen kiosk mode:

1. Install Chromium:
```bash
sudo apt-get install chromium-browser
```

2. Make kiosk script executable:
```bash
chmod +x scripts/kiosk.sh
```

3. Add to autostart:
Create `~/.config/autostart/aistudio.desktop`:
```ini
[Desktop Entry]
Type=Application
Name=AI Photo Studio
Exec=/home/pi/AIStudio/scripts/kiosk.sh
```

## 🔧 Troubleshooting

### Camera Not Working
```bash
# Check permissions
groups  # Should include 'video'

# Test camera
ls -l /dev/video0
```

### OpenCV Issues
```bash
# Install system OpenCV
sudo apt-get install libopencv-dev python3-opencv

# Rebuild node module (if needed)
cd backend
npm rebuild opencv4nodejs
```

### Port Already in Use
Change `PORT` in `.env` file.

### Printer Not Working
```bash
# Check printer
lpstat -p

# Test print
lp /path/to/image.jpg
```

## 📚 More Information

- Full documentation: See `README.md`
- Deployment guide: See `DEPLOYMENT.md`
- Implementation details: See `IMPLEMENTATION_CHECKLIST.md`

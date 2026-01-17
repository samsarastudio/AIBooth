# AI Photo Studio - Deployment Guide

## Quick Start

### 1. Build Frontend (on Development Machine)

```bash
cd frontend
npm install
npm run build
```

This creates the `frontend/build` directory with production-ready static files.

### 2. Copy to Raspberry Pi

Copy the entire `AIStudio` folder to your Raspberry Pi (e.g., via SCP, USB drive, or Git).

### 3. Install on Raspberry Pi

```bash
cd AIStudio
chmod +x scripts/install.sh
./scripts/install.sh
```

Or manually:

```bash
# Install system dependencies
sudo apt-get update
sudo apt-get install -y nodejs npm libopencv-dev python3-opencv cups

# Install Node.js 18+ if not available
# Download from https://nodejs.org/ or use nvm

# Install backend dependencies
cd backend
npm install

# Set camera permissions
sudo usermod -a -G video $USER
# Log out and back in for permissions to take effect
```

### 4. Configure Environment

```bash
cp .env.example .env
nano .env
```

Update with your settings:
- `COMFY_CLOUD_API_KEY` - Your Comfy Cloud API key
- `CAMERA_DEVICE` - Camera device path (default: `/dev/video0`)
- `PRINTER_NAME` - Printer name (default: `default`)

### 5. Start the Application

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

### 6. Access the Application

Open browser to `http://localhost:3000` or `http://<pi-ip-address>:3000`

## Kiosk Mode Setup

### Option 1: Using the Kiosk Script

1. Make script executable:
```bash
chmod +x scripts/kiosk.sh
```

2. Add to autostart (create `~/.config/autostart/aistudio.desktop`):
```ini
[Desktop Entry]
Type=Application
Name=AI Photo Studio
Exec=/home/pi/AIStudio/scripts/kiosk.sh
```

### Option 2: Using Systemd Service

1. Copy service file:
```bash
sudo cp scripts/aistudio.service /etc/systemd/system/
```

2. Enable and start:
```bash
sudo systemctl enable aistudio.service
sudo systemctl start aistudio.service
```

3. Configure Chromium kiosk mode separately (see Option 1)

## Adding Outfits and Backgrounds

Use the admin API endpoints to add outfits and backgrounds:

```bash
# Add an outfit
curl -X POST http://localhost:3000/api/outfits \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Casual",
    "description": "Casual everyday wear",
    "prompt_template": "Dress the character in casual, comfortable clothing suitable for everyday activities."
  }'

# Add a background
curl -X POST http://localhost:3000/api/backgrounds \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Beach",
    "description": "Tropical beach scene",
    "prompt_template": "Place the character on a beautiful tropical beach with white sand, clear blue water, and palm trees in the background."
  }'
```

## Troubleshooting

### Camera Not Working

1. Check camera permissions:
```bash
groups  # Should include 'video'
```

2. Test camera access:
```bash
ls -l /dev/video0
```

3. Check if OpenCV can access camera:
```bash
python3 -c "import cv2; cap = cv2.VideoCapture(0); print('Camera OK' if cap.isOpened() else 'Camera Failed')"
```

### OpenCV Installation Issues

If `opencv4nodejs` fails to install:

1. Ensure system OpenCV is installed:
```bash
sudo apt-get install libopencv-dev python3-opencv
```

2. Try alternative camera library:
   - Edit `backend/services/cameraService.js` to use `node-webcam` instead
   - Install: `npm install node-webcam`

### Printing Not Working

1. Check printer status:
```bash
lpstat -p
```

2. Test print:
```bash
lp /path/to/test/image.jpg
```

3. Configure printer:
```bash
lpoptions -d <printer-name>
```

### Port Already in Use

Change the port in `.env`:
```
PORT=3001
```

## Performance Optimization

1. **Reduce image size**: Images are automatically resized to max 1920x1080
2. **Use SSD**: Store database and uploads on SSD for better performance
3. **Increase swap**: Add swap space if running out of memory
4. **Close other apps**: Free up resources for the photo studio

## Security Notes

- Change default API keys
- Use firewall to restrict access if needed
- Keep system updated: `sudo apt-get update && sudo apt-get upgrade`

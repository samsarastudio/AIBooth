# Local Testing Guide

## Prerequisites

1. **Node.js 18+** installed
2. **npm** or **yarn** package manager
3. **Camera** (optional - for camera testing, can use webcam or mock)
4. **Comfy Cloud API Key** (required for image generation)

## Quick Start

### Option 1: Full Local Development (Recommended)

#### Step 1: Install Backend Dependencies
```bash
cd backend
npm install
```

#### Step 2: Configure Environment
Create `.env` file in the project root:
```bash
COMFY_CLOUD_API_KEY=comfyui-33009dfa8de5fa3c5eee64394fb483dd71d302eac652cfc2c2c2c4d4e567ea4d
COMFY_CLOUD_BASE_URL=https://cloud.comfy.org
PORT=3000
NODE_ENV=development
CAMERA_DEVICE=0
DB_PATH=./database/studio.db
PRINTER_NAME=default
```

**Note for Windows:**
- Camera device: Use `0` for default webcam instead of `/dev/video0`
- Printer: May not work on Windows, but won't break the app

#### Step 3: Initialize Database
```bash
cd backend
node -e "require('./models/database').connect().then(() => console.log('Database initialized'))"
```

Or run the seed script:
```bash
node ../scripts/seed-data.js
```

#### Step 4: Start Backend Server
```bash
cd backend
npm start
# or for development with auto-reload:
npm run dev
```

Backend will run on `http://localhost:3000`

#### Step 5: Install Frontend Dependencies
Open a new terminal:
```bash
cd frontend
npm install
```

#### Step 6: Start Frontend Development Server
```bash
cd frontend
npm run dev
```

Frontend will run on `http://localhost:3001` and proxy API calls to backend on port 3000.

#### Step 7: Open Browser
Navigate to: `http://localhost:3001`

---

### Option 2: Production Build Testing

#### Step 1-3: Same as above (install backend, configure, start backend)

#### Step 4: Build Frontend
```bash
cd frontend
npm install
npm run build
```

#### Step 5: Start Backend (serves frontend)
```bash
cd backend
# Make sure NODE_ENV=production in .env
npm start
```

#### Step 6: Open Browser
Navigate to: `http://localhost:3000`

---

## Testing Without Camera (Mock Mode)

If you don't have a camera or OpenCV isn't working:

### Option A: Mock Camera Service

Create `backend/services/cameraService.mock.js`:
```javascript
const fs = require('fs');
const path = require('path');

class CameraService {
  async initialize() {
    console.log('Mock camera initialized');
    return true;
  }

  async capturePhoto() {
    // Return a placeholder image
    const placeholderPath = path.join(__dirname, '../uploads/placeholder.jpg');
    // You can create a placeholder image or use an existing one
    return {
      filename: 'placeholder.jpg',
      filepath: placeholderPath,
      size: 0
    };
  }

  async getFrame() {
    // Return a placeholder frame
    const placeholderPath = path.join(__dirname, '../uploads/placeholder.jpg');
    return fs.readFileSync(placeholderPath);
  }
}

module.exports = new CameraService();
```

Then temporarily modify `backend/routes/camera.js`:
```javascript
// const cameraService = require('../services/cameraService');
const cameraService = require('../services/cameraService.mock');
```

### Option B: Skip Camera Testing

You can test the rest of the flow by:
1. Using the API directly to upload an image
2. Testing style selection
3. Testing generation flow

---

## Testing Individual Components

### Test Database
```bash
cd backend
node -e "
const db = require('./models/database');
db.connect().then(async () => {
  const outfits = await db.getAllOutfits();
  console.log('Outfits:', outfits);
  await db.close();
});
"
```

### Test Comfy Cloud API
```bash
cd backend
node -e "
const comfy = require('./services/comfyCloud');
console.log('Comfy Cloud service loaded');
// Test upload (requires actual image file)
"
```

### Test API Endpoints

#### Get Outfits
```bash
curl http://localhost:3000/api/outfits
```

#### Get Backgrounds
```bash
curl http://localhost:3000/api/backgrounds
```

#### Health Check
```bash
curl http://localhost:3000/api/health
```

#### Capture Photo (if camera available)
```bash
curl -X POST http://localhost:3000/api/camera/capture
```

---

## Common Issues & Solutions

### Issue: OpenCV Not Installing
**Solution:** On Windows, OpenCV may not install. Options:
1. Skip camera testing (use mock)
2. Install OpenCV manually: `npm install --build-from-source opencv4nodejs`
3. Use WSL (Windows Subsystem for Linux)

### Issue: Port Already in Use
**Solution:** Change port in `.env`:
```
PORT=3001
```

### Issue: Database Not Found
**Solution:** Ensure `database/` directory exists:
```bash
mkdir database
```

### Issue: Frontend Can't Connect to Backend
**Solution:** 
1. Check backend is running on port 3000
2. Check CORS is enabled in backend
3. Check proxy configuration in `frontend/vite.config.js`

### Issue: Camera Not Working on Windows
**Solution:**
- Use device index `0` instead of `/dev/video0`
- Install camera drivers
- Test with a simple OpenCV script first

---

## Testing Workflow

### 1. Test Attract Screen
- Should show animated background
- Should auto-advance after 10 seconds
- Should advance on click/touch

### 2. Test Instructions Screen
- Should display instructions
- "Continue" button should work

### 3. Test Style Selection
- Should load outfits and backgrounds from API
- Should allow selection
- Should enable "Continue" when both selected

### 4. Test Camera Capture
- Should show camera preview (if available)
- Should capture photo on button click
- Should show preview after capture

### 5. Test Generation
- Should upload image to Comfy Cloud
- Should show progress
- Should display result when complete

### 6. Test Printing
- Should trigger print on "Confirm & Print"
- May not work on Windows (requires CUPS/Linux)

---

## Development Tips

### Hot Reload
- Backend: Use `npm run dev` (requires nodemon)
- Frontend: Vite automatically reloads on file changes

### Debugging
- Backend: Use `console.log()` or Node.js debugger
- Frontend: Use browser DevTools (F12)
- Check browser console for errors
- Check terminal for backend logs

### API Testing
Use tools like:
- **Postman** or **Insomnia** for API testing
- **curl** commands (see above)
- Browser DevTools Network tab

### Database Inspection
```bash
# Install SQLite CLI tool
# Then:
sqlite3 database/studio.db
.tables
SELECT * FROM outfits;
```

---

## Next Steps After Local Testing

1. **Build Frontend for Production:**
   ```bash
   cd frontend
   npm run build
   ```

2. **Test Production Build:**
   ```bash
   cd backend
   # Set NODE_ENV=production in .env
   npm start
   ```

3. **Deploy to Raspberry Pi:**
   - Copy entire project folder
   - Follow `DEPLOYMENT.md` guide

---

## Quick Test Checklist

- [ ] Backend starts without errors
- [ ] Frontend starts without errors
- [ ] Database initializes
- [ ] API endpoints respond
- [ ] Attract screen displays
- [ ] Style selection loads data
- [ ] Camera capture works (or mock works)
- [ ] Generation flow completes
- [ ] Result screen displays

---

## Need Help?

- Check `README.md` for general information
- Check `DEPLOYMENT.md` for deployment details
- Check `IMPLEMENTATION_CHECKLIST.md` for feature list
- Check browser console and terminal for error messages

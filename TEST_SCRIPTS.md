# Test Scripts for Local Testing

## Quick Test Commands

### 1. Test Database Connection
```bash
cd backend
node -e "require('./models/database').connect().then(() => { console.log('✓ Database connected'); process.exit(0); }).catch(err => { console.error('✗ Error:', err.message); process.exit(1); });"
```

### 2. Seed Test Data
```bash
node scripts/seed-data.js
```

### 3. Test API Endpoints

#### Health Check
```bash
curl http://localhost:3000/api/health
```

#### Get Outfits
```bash
curl http://localhost:3000/api/outfits
```

#### Get Backgrounds
```bash
curl http://localhost:3000/api/backgrounds
```

#### Get Prompts
```bash
curl http://localhost:3000/api/prompts
```

### 4. Test Camera (if available)
```bash
curl -X POST http://localhost:3000/api/camera/capture
```

### 5. Test Workflow Service
```bash
cd backend
node -e "
const workflowService = require('./services/workflowService');
const workflow = workflowService.getTemplate();
console.log('Workflow template loaded:', Object.keys(workflow).length, 'nodes');
"
```

## Windows PowerShell Test Commands

### Health Check
```powershell
Invoke-WebRequest -Uri http://localhost:3000/api/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

### Get Outfits
```powershell
Invoke-WebRequest -Uri http://localhost:3000/api/outfits -UseBasicParsing | Select-Object -ExpandProperty Content | ConvertFrom-Json
```

### Capture Photo
```powershell
Invoke-WebRequest -Uri http://localhost:3000/api/camera/capture -Method POST -UseBasicParsing | Select-Object -ExpandProperty Content
```

## Test Workflow

### Complete Test Flow Script

Create `test-local.sh` (Linux/Mac) or `test-local.ps1` (Windows):

#### Linux/Mac (`test-local.sh`)
```bash
#!/bin/bash

echo "=== Testing AI Photo Studio Locally ==="

# Check if backend is running
echo "1. Checking backend..."
if curl -s http://localhost:3000/api/health > /dev/null; then
    echo "   ✓ Backend is running"
else
    echo "   ✗ Backend is not running. Start it with: cd backend && npm start"
    exit 1
fi

# Test database
echo "2. Testing database..."
OUTFITS=$(curl -s http://localhost:3000/api/outfits)
if [ $? -eq 0 ]; then
    echo "   ✓ Database connection working"
    echo "   Found $(echo $OUTFITS | grep -o '"id"' | wc -l) outfits"
else
    echo "   ✗ Database connection failed"
fi

# Test frontend
echo "3. Testing frontend..."
if curl -s http://localhost:3001 > /dev/null; then
    echo "   ✓ Frontend is running"
else
    echo "   ⚠ Frontend is not running (optional for API testing)"
fi

echo ""
echo "=== Test Complete ==="
echo "Backend: http://localhost:3000"
echo "Frontend: http://localhost:3001"
```

#### Windows (`test-local.ps1`)
```powershell
Write-Host "=== Testing AI Photo Studio Locally ===" -ForegroundColor Cyan

# Check if backend is running
Write-Host "1. Checking backend..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri http://localhost:3000/api/health -UseBasicParsing -ErrorAction Stop
    Write-Host "   ✓ Backend is running" -ForegroundColor Green
} catch {
    Write-Host "   ✗ Backend is not running. Start it with: cd backend && npm start" -ForegroundColor Red
    exit 1
}

# Test database
Write-Host "2. Testing database..." -ForegroundColor Yellow
try {
    $outfits = Invoke-WebRequest -Uri http://localhost:3000/api/outfits -UseBasicParsing | ConvertFrom-Json
    Write-Host "   ✓ Database connection working" -ForegroundColor Green
    Write-Host "   Found $($outfits.Count) outfits" -ForegroundColor Green
} catch {
    Write-Host "   ✗ Database connection failed" -ForegroundColor Red
}

# Test frontend
Write-Host "3. Testing frontend..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri http://localhost:3001 -UseBasicParsing -ErrorAction Stop
    Write-Host "   ✓ Frontend is running" -ForegroundColor Green
} catch {
    Write-Host "   ⚠ Frontend is not running (optional for API testing)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "=== Test Complete ===" -ForegroundColor Cyan
Write-Host "Backend: http://localhost:3000"
Write-Host "Frontend: http://localhost:3001"
```

## Manual Testing Checklist

### Backend Tests
- [ ] Server starts on port 3000
- [ ] Health endpoint responds: `GET /api/health`
- [ ] Database initializes correctly
- [ ] Outfits endpoint: `GET /api/outfits`
- [ ] Backgrounds endpoint: `GET /api/backgrounds`
- [ ] Camera capture: `POST /api/camera/capture` (if camera available)
- [ ] Camera stream: `GET /api/camera/stream` (if camera available)

### Frontend Tests
- [ ] Frontend dev server starts on port 3001
- [ ] Attract screen displays
- [ ] Instructions screen displays
- [ ] Style selection loads outfits/backgrounds
- [ ] Camera preview works (if camera available)
- [ ] Processing screen shows progress
- [ ] Result screen displays generated image

### Integration Tests
- [ ] Frontend can communicate with backend API
- [ ] Style selection fetches data from backend
- [ ] Camera capture works end-to-end
- [ ] Image generation flow completes
- [ ] Print functionality works (on Linux)

## Browser Testing

1. Open browser DevTools (F12)
2. Go to Network tab
3. Navigate through the app
4. Check for:
   - API calls completing successfully
   - No CORS errors
   - No 404 errors
   - Images loading correctly

## Troubleshooting Tests

### Backend Not Starting
```bash
# Check if port is in use
# Linux/Mac:
lsof -i :3000
# Windows:
netstat -ano | findstr :3000

# Check Node.js version
node --version  # Should be 18+
```

### Database Errors
```bash
# Check if database directory exists
ls -la database/

# Check database file
# Linux/Mac:
file database/studio.db
# Windows:
Get-Item database/studio.db
```

### Frontend Build Errors
```bash
cd frontend
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run build
```

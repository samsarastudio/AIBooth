#!/bin/bash

# Kiosk mode startup script for Raspberry Pi
# This script starts Chromium in kiosk mode pointing to the AI Studio

# Wait for network
sleep 5

# Disable screen blanking
xset s off
xset -dpms
xset s noblank

# Start Chromium in kiosk mode
chromium-browser \
  --kiosk \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --disable-restore-session-state \
  --autoplay-policy=no-user-gesture-required \
  http://localhost:3000

#!/bin/bash

# AI Photo Studio Installation Script for Raspberry Pi 5

echo "Installing AI Photo Studio dependencies..."

# Update package list
sudo apt-get update

# Install Node.js (if not already installed)
if ! command -v node &> /dev/null; then
    echo "Installing Node.js..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

# Install system dependencies
echo "Installing system dependencies..."
sudo apt-get install -y \
    libopencv-dev \
    python3-opencv \
    cups \
    chromium-browser

# Install backend dependencies
echo "Installing backend dependencies..."
cd backend
npm install

# Set camera permissions
echo "Setting up camera permissions..."
sudo usermod -a -G video $USER

echo "Installation complete!"
echo "Please log out and back in for camera permissions to take effect."
echo "Then run: cd backend && npm start"

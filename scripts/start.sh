#!/bin/bash

# AI Photo Studio Startup Script

cd "$(dirname "$0")/.."

# Check if .env exists
if [ ! -f .env ]; then
    echo "Error: .env file not found. Please copy .env.example to .env and configure it."
    exit 1
fi

# Start backend server
cd backend
node server.js

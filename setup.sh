#!/bin/bash

# CodeCompare AI Setup Script

set -e

echo "=================================="
echo "CodeCompare AI Setup"
echo "=================================="

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is not installed"
    exit 1
fi

echo "Node.js version: $(node --version)"

# Install root dependencies
echo ""
echo "Installing root dependencies..."
npm install

# Install frontend dependencies
echo ""
echo "Installing frontend dependencies..."
cd frontend
npm install
cd ..

# Install backend dependencies
echo ""
echo "Installing backend dependencies..."
cd backend
npm install
cd ..

# Create .env files if they don't exist
echo ""
echo "Setting up environment files..."

if [ ! -f frontend/.env ]; then
    cp frontend/.env.example frontend/.env
    echo "Created frontend/.env - Please fill in your Firebase configuration"
fi

if [ ! -f backend/.env ]; then
    cp backend/.env.example backend/.env
    echo "Created backend/.env - Please fill in your Firebase and Gemini configuration"
fi

echo ""
echo "=================================="
echo "Setup Complete!"
echo "=================================="
echo ""
echo "Next steps:"
echo "1. Configure your Firebase credentials in frontend/.env"
echo "2. Configure Firebase Admin and Gemini API keys in backend/.env"
echo "3. Enable Firebase Authentication, Firestore, and Storage"
echo "4. Run 'npm run dev' to start the application"
echo ""
echo "Frontend: http://localhost:5173"
echo "Backend: http://localhost:3001"
echo ""

#!/bin/bash
# CollabDocs — One-command local setup
set -e

echo ""
echo "╔════════════════════════════════════════╗"
echo "║     CollabDocs — Local Setup           ║"
echo "╚════════════════════════════════════════╝"
echo ""

# 1. Generate JWT secret
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
echo "✓ Generated JWT secret"

# 2. Backend .env
if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  # Replace placeholder with real secret
  if [[ "$OSTYPE" == "darwin"* ]]; then
    sed -i '' "s/REPLACE_WITH_STRONG_64_CHAR_RANDOM_SECRET/$JWT_SECRET/" backend/.env
  else
    sed -i "s/REPLACE_WITH_STRONG_64_CHAR_RANDOM_SECRET/$JWT_SECRET/" backend/.env
  fi
  echo "✓ Created backend/.env"
else
  echo "  backend/.env already exists — skipping"
fi

# 3. Frontend .env
if [ ! -f frontend/.env ]; then
  cp frontend/.env.example frontend/.env
  echo "✓ Created frontend/.env"
else
  echo "  frontend/.env already exists — skipping"
fi

# 4. Install dependencies
echo ""
echo "Installing backend dependencies..."
(cd backend && npm install)

echo ""
echo "Installing frontend dependencies..."
(cd frontend && npm install)

# 5. Create uploads dir
mkdir -p backend/uploads

echo ""
echo "╔════════════════════════════════════════╗"
echo "║  Setup complete!                       ║"
echo "║                                        ║"
echo "║  Start MongoDB, then run:              ║"
echo "║    cd backend && npm run dev           ║"
echo "║    cd frontend && npm run dev          ║"
echo "║                                        ║"
echo "║  Or from root:                         ║"
echo "║    npm install && npm run dev          ║"
echo "║                                        ║"
echo "║  App: http://localhost:3000            ║"
echo "║  API: http://localhost:5000            ║"
echo "║  WS:  ws://localhost:5001              ║"
echo "╚════════════════════════════════════════╝"
echo ""

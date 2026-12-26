# Krikbuzz Live

A real-time cricket match centre with AI-powered
commentary, predictions, fan chat and match Q&A.

Built for India AI Open Round 2.

## Tech Stack

- React + Vite
- Node.js + Express
- MongoDB + Mongoose
- Native WebSocket (planned)
- JWT Authentication (planned)
- LLM integration (planned)

## Local Setup

1. Install Node.js.
2. Create a MongoDB Atlas database.
3. Copy the server and client .env.example files
   to .env and configure the required values.
4. Install backend dependencies using npm install.
5. Start backend using npm run dev.
6. Install frontend dependencies using npm install.
7. Start frontend using npm run dev.

## Local URLs

Frontend: http://localhost:5173

Backend: http://localhost:5000

## API Endpoints

GET /api/health
GET /api/matches
GET /api/matches/demo

## Current Development Status

- [x] Project foundation
- [x] MongoDB connection
- [x] Health API
- [x] Demo match initialization
- [x] Responsive frontend foundation
- [ ] Authentication and roles
- [ ] Ball simulator
- [ ] WebSocket and replay
- [ ] Predictions and leaderboard
- [ ] Fan chat
- [ ] AI commentary and match Q&A
- [ ] Testing and deployment
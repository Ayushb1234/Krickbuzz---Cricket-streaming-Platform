# Krikbuzz Live Client

React + Vite frontend for Krikbuzz Live. For full setup and API
details, see the [main README](../Readme.md).

## Run

```bash
npm install
node ./node_modules/vite/bin/vite.js
```

Copy `.env.example` to `.env` first, and start the backend before
opening http://localhost:5173.

## Main Files

| File | Purpose |
|---|---|
| `src/App.jsx` | Page layout and scoreboard |
| `src/hooks/useMatchSocket.js` | Live connection, replay and saved score |
| `src/components/BallFeed.jsx` | Ball-by-ball history |
| `src/components/PredictionPanel.jsx` | Predictions, history and leaderboard |
<<<<<<< HEAD
=======
| `src/components/ChatPanel.jsx` | Fan chat |
>>>>>>> bb5baaa (Phase 6 completed)
| `src/components/AccountPanel.jsx` | Login, signup and account display |
| `src/context/AuthProvider.jsx` | Logged-in user state |
| `src/services/api.js` | REST API calls |

## Other Commands

```bash
npm run build
npm run lint
```

# Krikbuzz Live Client

React + Vite frontend for Krikbuzz Live. For full setup and API
details, see the [main README](../README.md).

## Run

```bash
npm install
node ./node_modules/vite/bin/vite.js
```

Start the backend first, then open http://localhost:5173. No `.env`
values are needed.

## Main Files

| File | Purpose |
|---|---|
| `src/App.jsx` | Page layout and scoreboard |
| `src/hooks/useMatchSocket.js` | Live connection, replay and saved score |
| `src/components/BallFeed.jsx` | Ball-by-ball history |
| `src/components/PredictionPanel.jsx` | Predictions, history and leaderboard |
| `src/components/ChatPanel.jsx` | Fan chat |
| `src/components/AskMatchPanel.jsx` | Questions about the match |
| `src/components/InningsSummary.jsx` | Innings highlights |
| `src/components/AccountPanel.jsx` | Login, signup and account display |
| `src/context/AuthProvider.jsx` | Logged-in user state |
| `src/services/api.js` | REST API calls |
| `src/services/urls.js` | API and WebSocket addresses |
| `src/sw.js` | Service worker: offline app and notifications |

## Other Commands

```bash
npm run build
npm run lint
```

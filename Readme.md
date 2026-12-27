# Krikbuzz Live

A real-time cricket match centre with live scores, ball-by-ball
<<<<<<< HEAD
updates, over predictions and a live leaderboard. Fan chat and AI
features are planned.
=======
updates, over predictions, a live leaderboard and moderated fan chat.
AI commentary and match Q&A are planned.
>>>>>>> bb5baaa (Phase 6 completed)

Built for India AI Open Round 2.

## Tech Stack

- React + Vite
- Node.js + Express
- MongoDB + Mongoose (Atlas or any replica set)
- Native WebSocket using `ws`
- JWT authentication with bcrypt password hashing
<<<<<<< HEAD
- LLM integration (planned)
=======
- AI chat moderation through an OpenAI-compatible API (Groq by default)

## Development Status

- [x] Module 1: Project foundation, health API, demo match
- [x] Module 2: Authentication and roles
- [x] Module 3: Ball simulator, scoring engine, ball history
- [x] Module 4: WebSocket live updates and reconnect replay
- [x] Module 5: Predictions and leaderboard
- [x] Module 6: Fan chat with AI moderation
- [ ] Module 7: AI commentary and match Q&A
- [ ] Deployment

## Project Structure

```text
client/
  src/
    components/   AccountPanel, BallFeed, PredictionPanel, ChatPanel
    context/      AuthContext, AuthProvider
    hooks/        useMatchSocket
    services/     api.js
    App.jsx
server/
  src/
    ai/           llm, moderation
    config/       MongoDB connection
    controllers/  Auth controller
    middleware/   Authentication, roles, errors, chat rate limit
    models/       User, Match, Ball, Prediction, Chat
    routes/       health, auth, match, prediction, chat
    scripts/      createAdmin
    services/     seed, scoring, simulator, matchEvents,
                  predictionRules, predictions, leaderboard, chat
    utils/        Auth helpers, sliding window
    websocket/    hub.js
    app.js
    server.js
  tests/          auth, scoring, balls, websocket-load,
                  prediction-rules, predictions, moderation,
                  chat-rate-limit, chat
```
>>>>>>> bb5baaa (Phase 6 completed)

## Development Status

- [x] Module 1: Project foundation, health API, demo match
- [x] Module 2: Authentication and roles
- [x] Module 3: Ball simulator, scoring engine, ball history
- [x] Module 4: WebSocket live updates and reconnect replay
- [x] Module 5: Predictions and leaderboard
- [ ] Module 6: Fan chat
- [ ] Module 7: AI commentary and match Q&A
- [ ] Deployment

## Project Structure

```text
client/
  src/
    components/   AccountPanel, BallFeed, PredictionPanel
    context/      AuthContext, AuthProvider
    hooks/        useMatchSocket
    services/     api.js
    App.jsx
server/
  src/
    config/       MongoDB connection
    controllers/  Auth controller
    middleware/   Authentication, roles, errors
    models/       User, Match, Ball, Prediction
    routes/       health, auth, match, prediction
    scripts/      createAdmin
    services/     seed, scoring, simulator, matchEvents,
                  predictionRules, predictions, leaderboard
    utils/        Auth helpers
    websocket/    hub.js
    app.js
    server.js
  tests/          auth, scoring, balls, websocket-load,
                  prediction-rules, predictions
```

## Local Setup

1. Install Node.js 22.24 or newer.
2. Create a MongoDB Atlas database. The simulator uses
   transactions, so a standalone local MongoDB will not work.
3. Copy `server/.env.example` to `server/.env` and
   `client/.env.example` to `client/.env`, then fill in the values.
4. Install dependencies in both folders:

   ```bash
   cd server
   npm install

   cd ../client
   npm install
   ```

5. Create the admin account (once), from `server/`:

   ```bash
   node ./src/scripts/createAdmin.js
   ```

6. Start the backend, from `server/`:

   ```bash
   node --watch ./src/server.js
   ```

7. Start the frontend in a second terminal, from `client/`:

   ```bash
   node ./node_modules/vite/bin/vite.js
   ```

`npm run dev` also works in both folders. The direct commands avoid
problems with special characters in Windows folder paths.

Frontend: http://localhost:5173

Backend: http://localhost:5000

## Environment Variables

Server (`server/.env`):

| Variable | Purpose |
|---|---|
| `PORT` | API port, default 5000 |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB connection string |
| `CLIENT_URL` | Allowed frontend origin, comma separated for several |
| `JWT_SECRET` | Random secret, at least 32 bytes |
| `JWT_EXPIRES_IN` | Token lifetime, default `1d` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by `createAdmin.js` |
| `SIMULATOR_INTERVAL_MS` | Time between balls, 500 to 2500, default 2000 |
<<<<<<< HEAD
=======
| `AI_BASE_URL` | OpenAI-compatible API URL, default Groq |
| `AI_API_KEY` | AI provider key, server only |
| `AI_MODEL` | Model name, such as `openai/gpt-oss-20b` |
| `AI_TIMEOUT_MS` | AI request timeout, 500 to 8000, default 4000 |
>>>>>>> bb5baaa (Phase 6 completed)

Client (`client/.env`):

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | REST API URL, such as `http://localhost:5000/api` |
| `VITE_WS_URL` | WebSocket URL, such as `ws://localhost:5000/ws` |

Use `https://` and `wss://` URLs after deployment.

Real `.env` files are ignored by git. Only `.env.example` files
should be committed.

## REST API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Server status |
| POST | `/api/auth/signup` | Public | Create a fan account |
| POST | `/api/auth/login` | Public | Log in and receive a JWT |
| GET | `/api/auth/me` | Logged in | Current user |
| GET | `/api/matches` | Public | All matches |
| GET | `/api/matches/:id` | Public | One match |
| GET | `/api/matches/:id/balls?since=N` | Public | Balls after sequence N |
| POST | `/api/matches/:id/simulate` | Admin | Generate one ball now |
| GET | `/api/matches/:id/predictions/window` | Public | Over open for predictions |
| POST | `/api/matches/:id/predictions` | Fan | Predict the next over |
| GET | `/api/matches/:id/predictions` | Logged in | Your latest 20 predictions |
| GET | `/api/matches/:id/leaderboard` | Public | Top 50 fans |
<<<<<<< HEAD
=======
| GET | `/api/matches/:id/chat?limit=50` | Public | Latest messages, 1 to 100 |
| POST | `/api/matches/:id/chat` | Logged in | Send a message, 1 to 300 characters |
>>>>>>> bb5baaa (Phase 6 completed)

Protected requests need an `Authorization: Bearer <token>` header.

Prediction body (`cycle` is optional, `bucket` is `0-5`, `6-10` or
`11+`):

```json
{ "innings": 1, "over": 8, "bucket": "6-10" }
```

<<<<<<< HEAD
=======
Chat body:

```json
{ "text": "Great shot!" }
```

Chat returns 422 for abusive messages, 429 after 5 messages in 10
seconds, and 503 when a message cannot be checked.

>>>>>>> bb5baaa (Phase 6 completed)
## WebSocket API

```text
ws://localhost:5000/ws?matchId=demo&since=105
```

The server first replays every saved ball after `since`, in order,
then sends `ready`, then sends new balls as they happen.

| Message type | Meaning |
|---|---|
| `ball` | One delivery. `replay` is `true` for missed balls |
| `ready` | Replay finished. `lastSeq` is the latest sequence sent |
| `leaderboard` | Updated rankings, sent after each over |
<<<<<<< HEAD
=======
| `chat` | New approved chat message |
>>>>>>> bb5baaa (Phase 6 completed)

The socket is read-only. All user actions use the REST API.

## Modules

### Module 1: Foundation

Express API, MongoDB connection, demo match and responsive frontend.

### Module 2: Authentication and roles

- Signup always creates a `fan`, even if another role is sent.
- Passwords are stored as bcrypt hashes.
- The server checks the JWT and the user's current role on every
  protected request.
- The frontend keeps the token in `sessionStorage`, so login survives
  a page refresh in the same tab.

### Module 3: Simulator and scoring

- One ball is generated about every 2 seconds.
- `scoring.js` handles runs, wickets, extras, free hits, strike
  rotation, innings changes and targets.
- The match score and the ball are saved in one MongoDB transaction.
- `seq` never resets, even when a new match cycle starts.
- The match continues from the saved score after a restart.

### Module 4: Realtime and replay

- Each match has its own room of connected clients.
- New balls that arrive during a replay are held and sent afterwards,
  so the order is always correct.
- Duplicates are ignored. A sequence gap forces a reconnect.
- A 15-second heartbeat removes dead connections, and very slow
  clients are disconnected so they can reconnect and catch up.
- The browser saves the score, recent balls and sequence together in
  `localStorage`, and retries with increasing delays up to 5 seconds.
<<<<<<< HEAD
=======
- Gaps of up to 300 balls (about 10 minutes) are replayed ball by ball.
  After a longer absence, the browser loads the latest score instead.
>>>>>>> bb5baaa (Phase 6 completed)

### Module 5: Predictions and leaderboard

- Fans predict the runs in the next over while the current over is
  being played. The first delivery locks the over, even a wide or
  no-ball.
- Correct range: 10 points. Adjacent range: 3 points. Otherwise 0.
- A unique database index allows one prediction per fan per over in
  each match cycle.
- Predictions and balls update the same match document in
  transactions, so a late prediction cannot slip in.
- Points are saved in the same transaction as the ball that ends the
  over, and scoring an over twice does not add points twice.
- Predictions for overs that are never played are cancelled.
- The leaderboard adds up points across all demo match cycles.

<<<<<<< HEAD
## Tests

Run from `server/`. The `auth`, `balls` and `websocket-load` tests need
the backend to be running. The `predictions` test connects directly to
=======
### Module 6: Fan chat and moderation

- Anyone can read the chat. Sending needs a login.
- Each user can send 5 messages in any 10 seconds. The limit runs
  before the AI check, so spam does not use up AI requests.
- Obvious abuse is blocked by local rules in English and Hinglish.
  Everything else is checked by the AI model.
- If the AI is unavailable, only a short list of safe cricket phrases
  is accepted. Other messages get a 503, never a free pass.
- Messages are saved first and broadcast second. Blocked messages are
  never saved.
- Chat text is sent to the configured AI provider for checking.

To check the real AI connection, run this from `server/`. The result
should show `source: 'llm'`:

```bash
node --input-type=module -e "import 'dotenv/config'; import { moderateChat } from './src/ai/moderation.js'; console.log(await moderateChat('I think the next over will be decisive.'));"
```

## Tests

Run from `server/`. The `auth`, `balls`, `websocket-load` and `chat`
tests need the backend to be running. The `predictions` test connects directly to
>>>>>>> bb5baaa (Phase 6 completed)
the database in `server/.env`.

```bash
node --test ./tests/scoring.test.js
node --test ./tests/auth.test.js
node --test ./tests/balls.test.js
node --test ./tests/websocket-load.test.js
node --test ./tests/prediction-rules.test.js
node --test ./tests/predictions.test.js
<<<<<<< HEAD
=======
node --test ./tests/moderation.test.js
node --test ./tests/chat-rate-limit.test.js
node --test ./tests/chat.test.js
>>>>>>> bb5baaa (Phase 6 completed)
```

| Test | Checks |
|---|---|
| `scoring` | 14 cricket scoring rules |
| `auth` | Signup, login, JWT and role security |
| `balls` | Continuous simulation and ordered replay |
| `websocket-load` | 50 clients, latency under 1 second, reconnect |
| `prediction-rules` | 13 rules for ranges, points and windows |
| `predictions` | Locking, duplicates, scoring and race conditions |
<<<<<<< HEAD

The auth test creates one fan account on each run, and the predictions
test creates temporary records that it deletes afterwards. Use a
=======
| `moderation` | 6 moderation rules with simulated AI replies |
| `chat-rate-limit` | 5 rolling rate limit rules |
| `chat` | Login, blocking, rate limit, broadcast and history |

The auth and chat tests leave test accounts and chat messages behind.
The predictions test deletes its temporary records. Use a
>>>>>>> bb5baaa (Phase 6 completed)
development database.

To test a deployed backend:

```bash
TEST_BASE_URL="https://your-backend-domain" node --test ./tests/websocket-load.test.js
```

## Known Limitations

- Run only one backend per database. Each backend runs its own
  simulator, and the WebSocket hub does not share events between
  servers.
- Every ball is kept, about 43,000 a day. There is no automatic
  cleanup yet.
<<<<<<< HEAD
- A returning visitor replays every ball missed since the last visit,
  which is slow after a long absence.
=======
- Free AI plans have low request limits. When the limit is reached, most
  chat messages get a 503 until it resets.
- The chat rate limit is kept in memory, so it resets on restart and is
  not shared between servers.
>>>>>>> bb5baaa (Phase 6 completed)
- Fans ranked below the top 50 do not see their own rank.
- Logging out removes the token from the browser but does not cancel
  it on the server before it expires.
- Cricket rules are simplified. Run-outs, byes and leg-byes are not
  included.

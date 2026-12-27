# Krikbuzz Live

A real-time cricket match centre with live scores, ball-by-ball
updates, over predictions, a live leaderboard, moderated fan chat,
AI commentary, match Q&A and innings highlights. It installs as an app,
shows the last score offline and can send wicket notifications.

Built for India AI Open Round 2.

**Live demo:** ADD_YOUR_LIVE_LINK_HERE

See [ARCHITECTURE.md](ARCHITECTURE.md) for diagrams, the data model and
trade-offs.

## Test Logins

| Role | Email | Password |
|---|---|---|
| Fan | `judge.fan@example.com` | `JudgeFan@2026` |
| Admin | `judge.admin@example.com` | `JudgeAdmin@2026` |

These are public demo accounts. Anyone can also sign up as a fan. The
admin can generate one ball with `POST /api/matches/demo/simulate`.

## Tech Stack

- React + Vite
- Node.js + Express
- MongoDB + Mongoose (Atlas or any replica set)
- Native WebSocket using `ws`
- JWT authentication with bcrypt password hashing
- AI moderation, commentary and Q&A through the Gemini API. The Claude API
  and OpenAI-compatible APIs also work

## Feature Status

| Requirement | Status | Notes |
|---|---|---|
| M1 Auth and roles | Done | JWT, bcrypt, roles checked on the server |
| M2 Live feed | Done | Sequenced balls, scorecard from legal balls |
| M3 Realtime | Done | WebSocket fan-out, ordered replay after `since` |
| M4 Predictions | Done | Locking, 10/3/0 points, live leaderboard |
| M5 Fan chat | Done | 5 messages per 10 seconds, AI moderation with 422 |
| M6 AI | Done | A grounded line for every ball, picked by AI within the provider quota, and match Q&A |
| M7 Product quality | Done | Mobile layout, loading, empty and error states, keyboard and screen reader support |
| G1 Redis scale-out | Not built | Plan in ARCHITECTURE.md |
| G2 Innings summary | Done | 3 highlights when an innings ends |
| Bonus: offline PWA | Done | Last scorecard works after an offline refresh |
| Bonus: wicket push | Done | Needs a logged-in fan and notification permission |
| Bonus: voice question | Done | In browsers with speech recognition, such as Chrome |

## AI Usage Log

AI in the product: chat moderation, picking commentary lines, picking
innings highlights and understanding questions. See ARCHITECTURE.md for
the guardrails.

AI used to build it:

| Tool | Used for |
|---|---|
| ChatGPT | Module plans, explanations and first version of most module code |
| Claude | Integrating the modules, finding and fixing bugs, test runs, deployment config and documentation |

Examples of problems found while testing the AI-written code:

- The planned AI model had been retired, so the provider and request
  format were changed.
- A returning visitor downloaded a full day of balls. Long absences now
  load the latest score instead.
- Several requests for a long ball history crashed a small server. The
  history is now streamed.
- Many signups together delayed live balls. Passwords are now hashed one
  at a time.

## Project Structure

```text
client/
  src/
    components/   AccountPanel, BallFeed, PredictionPanel, ChatPanel,
                  AskMatchPanel, InningsSummary, OfflineScorecard,
                  WicketAlerts
    context/      AuthContext, AuthProvider
    hooks/        useMatchSocket, useCommentaryBackfill,
                  useOfflineScorecard, useSpeechInput
    services/     api.js, urls.js
    sw.js         Service worker
    App.jsx
server/
  scripts/        ws-load, ws-probe
  src/
    ai/           llm, moderation, grounded, askIntent, budget
    config/       MongoDB connection
    controllers/  Auth controller
    middleware/   Authentication, roles, errors, chat rate limit
    models/       User, Match, Ball, Prediction, Chat,
                  PushSubscription
    routes/       health, auth, match, prediction, chat, matchAI, push
    scripts/      createAdmin, createTestUsers
    services/     seed, scoring, simulator, matchEvents,
                  predictionRules, predictions, leaderboard, chat,
                  matchFacts, ask.service, aiWorker, push.service
    utils/        Auth helpers, sliding window
    websocket/    hub.js
    app.js
    server.js
  tests/          auth, scoring, balls, websocket-load,
                  prediction-rules, predictions, moderation,
                  chat-rate-limit, chat, ai, ai-budget, ai-live,
                  push, ws-reconnect
render.yaml       Render deployment
.github/          CI workflow
```

## Local Setup

1. Install Node.js 22.24 or newer.
2. Create a MongoDB Atlas database. The simulator uses
   transactions, so a standalone local MongoDB will not work.
3. Copy `server/.env.example` to `server/.env` and
   `client/.env.example` to `client/.env`, then fill in the server
   values.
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

   To create the public test logins as well:

   ```bash
   node ./src/scripts/createTestUsers.js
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
| `AI_BASE_URL` | Gemini, Claude or an OpenAI-compatible API URL |
| `AI_API_KEY` | AI provider key, server only |
| `AI_MODEL` | Model name, such as `gemini-3.5-flash-lite` |
| `AI_WORKSPACE_ID` | Only for Claude keys not limited to one workspace |
| `AI_TIMEOUT_MS` | AI request timeout, 500 to 8000, default 4000 |
| `AI_BACKGROUND_DAILY_LIMIT` | AI calls a day for commentary and highlights, default 40 |
| `AI_COMMENTARY_BALLS` | `key` for wickets and sixes only, `all` for every ball |
| `VAPID_SUBJECT` | Contact for push services, `mailto:` plus your email |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web push keys |
| `PUBLIC_URL` | Deployed website URL. Not needed on Render |
| `TRUST_PROXY` | Number of proxies in front of the server, 3 on Render |

Create the push keys once, from `server/`, and keep them. New keys stop
all saved alerts from working:

```bash
node --input-type=module -e "import { generateVAPIDKeys } from 'web-push'; console.log(generateVAPIDKeys())"
```

Client (`client/.env`) needs no values. In development it uses
`localhost:5000`, and in production the address of the website itself.
Set `VITE_API_URL` and `VITE_WS_URL` only if the API is hosted
separately.

Real `.env` files are ignored by git. Only `.env.example` files
should be committed.

## REST API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Server status |
| GET | `/api/clock` | Public | Server time, used by the load test |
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
| GET | `/api/matches/:id/chat?limit=50` | Public | Latest messages, 1 to 100 |
| POST | `/api/matches/:id/chat` | Logged in | Send a message, 1 to 300 characters |
| POST | `/api/matches/:id/ask` | Public | Ask a question, 1 to 240 characters |
| GET | `/api/matches/:id/summaries` | Public | Latest 10 innings highlights |
| GET | `/api/push/public-key` | Public | Web push public key |
| POST, DELETE | `/api/push/subscribe` | Logged in | Turn wicket alerts on or off |

Protected requests need an `Authorization: Bearer <token>` header.

Prediction body (`cycle` is optional, `bucket` is `0-5`, `6-10` or
`11+`):

```json
{ "innings": 1, "over": 8, "bucket": "6-10" }
```

Chat body:

```json
{ "text": "Great shot!" }
```

Chat returns 422 for abusive messages, 429 after 5 messages in 10
seconds, and 503 when a message cannot be checked.

Ask body:

```json
{ "question": "Who is the top scorer?" }
```

Each IP address can ask 10 questions in 30 seconds.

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
| `chat` | New approved chat message |
| `commentary` | Commentary for a ball that was already sent |
| `innings-summary` | Highlights of a completed innings |

The socket is read-only. All user actions use the REST API.

## Modules

### Module 1: Foundation

Express API, MongoDB connection, demo match and responsive frontend.

### Module 2: Authentication and roles

- Signup always creates a `fan`, even if another role is sent.
- Passwords are stored as bcrypt hashes. They are hashed one at a time,
  so many signups together do not delay live balls.
- The server checks the JWT and the user's current role on every
  protected request.
- The frontend keeps the token in `sessionStorage`, so login survives
  a page refresh in the same tab.

### Module 3: Simulator and scoring

- One ball is generated about every 2 seconds.
- `scoring.js` handles runs, wickets, extras, free hits, strike
  rotation, innings changes and targets.
- The match score and the ball are saved in one MongoDB transaction.
- The ball history is streamed, so a long history does not need much
  memory.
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
- Gaps of up to 300 balls (about 10 minutes) are replayed ball by ball.
  After a longer absence, the browser loads the latest score instead.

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

### Module 7: AI commentary, Q&A and highlights

- A background worker adds commentary after each ball is saved and
  broadcast, so a slow AI never delays the score.
- The AI never writes numbers. It picks one of several lines built from
  the saved ball, or three highlights built from the innings data.
- For questions, the AI only works out what is being asked. MongoDB
  calculates the answer, limited to one saved sequence number.
- Common questions are matched by rules and use no AI request.
- Predictions, other matches and unsupported questions are refused.
- If the AI fails or is over budget, commentary and highlights use the
  first grounded option and are stored with source `fallback`.

AI budget: one ball every 2 seconds is about 43,000 balls a day, far
more than free AI plans allow. Without other settings, commentary and
highlights use at most about 40 AI calls a day, spread over the day, and only for
wickets, sixes and innings endings. The rest of the quota stays free
for chat moderation and questions. `render.yaml` uses 300 a day, which
suits the Gemini free plan. With a paid plan, use these values to let
the AI pick the line for every ball:

```text
AI_BACKGROUND_DAILY_LIMIT=50000
AI_COMMENTARY_BALLS=all
```

After a failed call, background AI pauses for one minute.

### Module 8: Production features

- Express serves the built website, so the site, API and WebSocket share
  one address.
- The app can be installed. A service worker stores the app files, and
  the last scorecard is saved in the browser, so an offline refresh
  shows the last known score. API responses are never cached.
- Logged-in fans can turn on wicket notifications. They are sent in the
  background and expired subscriptions are removed.
- Questions can be spoken in browsers that support it. The text is
  shown first and sent only when the fan presses Send.

## Deployment (Render)

`render.yaml` runs everything as one service.

1. In MongoDB Atlas, open Network Access and allow `0.0.0.0/0`.
2. Push the project to GitHub.
3. In Render, choose New, then Blueprint, and select the repository.
4. Enter `MONGODB_URI`, `AI_API_KEY`, `VAPID_SUBJECT`,
   `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` when asked.
5. Stop the local server, because two servers on one database run the
   match twice as fast.
6. Test the live address:

   ```bash
   TEST_BASE_URL=https://YOUR-APP.onrender.com CLIENTS=50 BALLS=20 npm run test:load
   TEST_BASE_URL=https://YOUR-APP.onrender.com npm run test:reconnect
   ```

Free Render services sleep after 15 minutes without traffic, which also
pauses the match. An uptime monitor that opens `/api/health` every 5
minutes keeps it awake.

To try the production build locally, run `npm run build` in `client/`,
then `NODE_ENV=production node ./src/server.js` in `server/`, and open
http://localhost:5000.

## Tests

Run from `server/`. The `auth`, `balls`, `websocket-load`, `chat`
and `ai-live` tests need the backend to be running. The `predictions` test connects directly to
the database in `server/.env`.

```bash
# Everything, with the backend running
TEST_BASE_URL=http://localhost:5000 npm test

# 50 fans, with a latency report
npm run test:load

# One file at a time
node --test ./tests/scoring.test.js
node --test ./tests/auth.test.js
node --test ./tests/balls.test.js
node --test ./tests/websocket-load.test.js
node --test ./tests/prediction-rules.test.js
node --test ./tests/predictions.test.js
node --test ./tests/moderation.test.js
node --test ./tests/chat-rate-limit.test.js
node --test ./tests/chat.test.js
node --test ./tests/ai.test.js
node --test ./tests/llm.test.js
node --test ./tests/ai-budget.test.js
node --test ./tests/push.test.js
TEST_BASE_URL=http://localhost:5000 node --test ./tests/ai-live.test.js
TEST_BASE_URL=http://localhost:5000 node --test ./tests/ws-reconnect.test.js
```

Commands that start with `TEST_BASE_URL=` use Git Bash syntax. Without
it, the `ai-live` and `ws-reconnect` tests are skipped.

| Test | Checks |
|---|---|
| `scoring` | 14 cricket scoring rules |
| `auth` | Signup, login, JWT and role security |
| `balls` | Continuous simulation and ordered replay |
| `websocket-load` | 50 clients, latency under 1 second, reconnect |
| `prediction-rules` | 13 rules for ranges, points and windows |
| `predictions` | Locking, duplicates, scoring and race conditions |
| `moderation` | 6 moderation rules with simulated AI replies |
| `chat-rate-limit` | 5 rolling rate limit rules |
| `chat` | Login, blocking, rate limit, broadcast and history |
| `ai` | 16 rules for grounded commentary, questions and highlights |
| `llm` | Gemini, Claude and OpenAI-compatible request formats |
| `ai-budget` | 5 rules for the background AI limit |
| `ai-live` | Live answers, commentary and highlights |
| `push` | Only real browser push services are accepted |
| `ws-reconnect` | Every missed ball is replayed before live updates |

The auth and chat tests leave test accounts and chat messages behind.
The predictions test deletes its temporary records. Use a
development database.

GitHub Actions runs lint, the build, all tests and the load test on
every push, using a temporary MongoDB and no real keys.

## Known Limitations

- Run only one backend per database. Each backend runs its own
  simulator, and the WebSocket hub does not share events between
  servers.
- Every ball is kept, about 43,000 a day. There is no automatic
  cleanup yet.
- Free AI plans have low request limits. When the limit is reached, most
  chat messages get a 503 until it resets.
- The chat and question limits and the AI budget are kept in memory, so
  they reset on restart and are not shared between servers.
- The question limit uses the IP address, so `TRUST_PROXY` must match the
  hosting platform.
- Wickets fall about every 40 seconds in the demo, so wicket alerts are
  frequent.
- Voice input depends on the browser, and some browsers send the audio to
  their own speech service.
- Fans ranked below the top 50 do not see their own rank.
- Logging out removes the token from the browser but does not cancel
  it on the server before it expires.
- Cricket rules are simplified. Run-outs, byes and leg-byes are not
  included.

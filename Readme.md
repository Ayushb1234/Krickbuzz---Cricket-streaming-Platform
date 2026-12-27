# Krikbuzz Live

A real-time cricket match centre with live scores, ball-by-ball
updates and reliable reconnect. Predictions, fan chat and AI
features are planned.

Built for India AI Open Round 2.

## Tech Stack

- React + Vite
- Node.js + Express
- MongoDB + Mongoose (Atlas or any replica set)
- Native WebSocket using `ws`
- JWT authentication with bcrypt password hashing
- LLM integration (planned)

## Development Status

- [x] Module 1: Project foundation, health API, demo match
- [x] Module 2: Authentication and roles
- [x] Module 3: Ball simulator, scoring engine, ball history
- [x] Module 4: WebSocket live updates and reconnect replay
- [ ] Module 5: Predictions and leaderboard
- [ ] Module 6: Fan chat
- [ ] Module 7: AI commentary and match Q&A
- [ ] Deployment

## Project Structure

```text
client/
  src/
    components/   AccountPanel, BallFeed
    context/      AuthContext, AuthProvider
    hooks/        useMatchSocket
    services/     api.js
    App.jsx
server/
  src/
    config/       MongoDB connection
    controllers/  Auth controller
    middleware/   Authentication, roles, errors
    models/       User, Match, Ball
    routes/       health, auth, match
    scripts/      createAdmin
    services/     seed, scoring, simulator, matchEvents
    utils/        Auth helpers
    websocket/    hub.js
    app.js
    server.js
  tests/          auth, scoring, balls, websocket-load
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

Protected requests need an `Authorization: Bearer <token>` header.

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

## Tests

Run from `server/`. All except the scoring tests need the backend to
be running.

```bash
node --test ./tests/scoring.test.js
node --test ./tests/auth.test.js
node --test ./tests/balls.test.js
node --test ./tests/websocket-load.test.js
```

| Test | Checks |
|---|---|
| `scoring` | 14 cricket scoring rules |
| `auth` | Signup, login, JWT and role security |
| `balls` | Continuous simulation and ordered replay |
| `websocket-load` | 50 clients, latency under 1 second, reconnect |

The auth test creates one fan account on each run, so use a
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
- A returning visitor replays every ball missed since the last visit,
  which is slow after a long absence.
- Logging out removes the token from the browser but does not cancel
  it on the server before it expires.
- Cricket rules are simplified. Run-outs, byes and leg-byes are not
  included.

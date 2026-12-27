<div align="center">

# 🏏 Krikbuzz Live

**A real-time cricket match centre with live scores, AI commentary, predictions and fan chat.**

Every ball reaches every fan the moment it is saved. Lose your network, and the app catches you up without missing a delivery.

![Node.js](https://img.shields.io/badge/Node.js-22.24+-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Transactions-47A248?logo=mongodb&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-Native-010101)
![PWA](https://img.shields.io/badge/PWA-Offline_ready-5A0FC8?logo=pwa&logoColor=white)

### [Live Demo](https://krickbuzz-cricket-streaming-platfor.vercel.app/)

[Features](#features) ·
[Quick Start](#quick-start) ·
[API](#api-reference) ·
[Testing](#testing) ·
[Deployment](#deployment) ·
[Architecture](ARCHITECTURE.md)

<br />

<img src="docs/images/scoreboard.png" alt="Live scoreboard with ball-by-ball feed and AI commentary" width="850" />

</div>

## Overview

When a big match is on, millions of fans open the same screen at the same
second. Krikbuzz Live is built around that moment:

- **Fast.** Balls are pushed over a native WebSocket. No polling.
- **Reliable.** A reconnecting fan gets every missed ball, in order,
  before the live ones.
- **Honest AI.** The AI never writes a number. Every statistic comes from
  the database.
- **Always on.** A built-in simulator plays an India vs Australia T20
  forever, one ball every 2 seconds.

Built for **India AI Open, Round 2**. The match and players are simulated.

## Test Logins

| Role | Email | Password | Can do |
|---|---|---|---|
| Fan | `judge.fan@example.com` | `JudgeFan@2026` | Predict, chat, wicket alerts |
| Admin | `judge.admin@example.com` | `JudgeAdmin@2026` | Chat, generate a ball through the API |

These are public demo accounts. Anyone can also sign up as a fan. Scores,
the leaderboard, chat history and Ask the Match work without a login.

## Features

<table>
<tr>
<td width="50%" valign="top">

**🎯 Predict & Win**

Predict the runs in the next over. Predictions lock on its first ball,
even a wide. Earn 10 points for the right range or 3 for the one next to
it, and climb a live leaderboard.

<img src="docs/images/predictions.png" alt="Prediction panel and live leaderboard" />

</td>
<td width="50%" valign="top">

**💬 Fan Zone**

Realtime chat for every match, with a limit of 5 messages per 10 seconds.
Abuse in English, Hindi or Hinglish is blocked before anyone sees it.

<img src="docs/images/chat.png" alt="Moderated live fan chat" />

</td>
</tr>
<tr>
<td width="50%" valign="top">

**✨ Ask the Match**

Ask by typing or by voice. Answers are calculated from stored balls and
show the delivery they are based on. Anything the data cannot answer is
refused.

<img src="docs/images/ask-the-match.png" alt="Ask the Match answering a question about the top scorer" />

</td>
<td width="50%" valign="top">

**🏆 Innings Highlights**

Three key facts appear as soon as an innings ends, picked by AI from
statistics that MongoDB has already calculated.

<img src="docs/images/innings-highlights.png" alt="Three highlights from a completed innings" />

</td>
</tr>
</table>

### Made for phones

<div align="center">

<img src="docs/images/mobile-live.png" alt="Live score on a phone" width="30%" />
<img src="docs/images/mobile-predict.png" alt="Predictions on a phone" width="30%" />
<img src="docs/images/mobile-offline.png" alt="Saved scorecard shown offline" width="30%" />

*Live score, predictions, and the saved scorecard with no internet*

</div>

### Feature status

| Requirement | Status | Details |
|---|:---:|---|
| M1 Auth and roles | ✅ | JWT, bcrypt, roles checked on the server |
| M2 Live feed | ✅ | Numbered balls, scorecard from legal balls only |
| M3 Realtime | ✅ | WebSocket fan-out, ordered replay after `since` |
| M4 Predictions | ✅ | Locking, one per fan per over, 10/3/0 points |
| M5 Fan chat | ✅ | Rate limit with 429, AI moderation with 422 |
| M6 AI | ✅ | Grounded line for every ball, match Q&A with refusals. AI picks the line within the provider quota |
| M7 Product quality | ✅ | Mobile layout, loading, empty and error states, keyboard and screen reader support |
| G1 Redis scale-out | ❌ | Not built. Plan in [ARCHITECTURE.md](ARCHITECTURE.md#what-breaks-first-at-100000-fans) |
| G2 Innings summary | ✅ | Three highlights when an innings ends |
| Bonus: offline PWA | ✅ | Installable, scorecard survives an offline refresh |
| Bonus: wicket push | ✅ | Needs a login and notification permission |
| Bonus: voice question | ✅ | In browsers with speech recognition, such as Chrome |

## How It Works

```mermaid
flowchart LR
  SIM["Ball simulator"] --> TX[("MongoDB<br/>one transaction:<br/>ball, score, points")]
  TX -- "after commit" --> HUB["WebSocket hub"]
  HUB -- "ball + seq" --> FANS["Every fan"]
  TX -. "in the background" .-> AI["AI worker"]
  AI -. "commentary" .-> HUB
  FANS -- "reconnect with last seq" --> HUB
```

| Challenge | Solution |
|---|---|
| A fan loses network | The browser reconnects with its last `seq`. The server joins it to the live room first, replays the missed balls, then sends the live balls it held back |
| A slow AI could delay the score | Balls are sent immediately. Commentary is added later as a separate message |
| The AI could invent statistics | It only picks from lines the server built, or identifies what a question is about. MongoDB does the maths |
| A prediction arrives as the over starts | Predictions and balls write the same document in transactions, so a late one is rejected |
| The AI provider fails | Commentary and common questions still work. Unchecked chat messages are held back, never published |

Full diagrams, the data model and trade-offs are in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | React 19, Vite 8, Axios, Lucide icons | Fast, component-based mobile UI |
| Offline and push | Service worker, Workbox, Web Push | Installable app and wicket alerts |
| Backend | Node.js, Express 5 | One language across the project |
| Realtime | Native WebSocket with `ws` | Small, standard, no custom protocol |
| Database | MongoDB with Mongoose | Transactions keep ball, score and points in step |
| AI | Gemini API | Moderation, commentary and question understanding. Claude and OpenAI-compatible APIs also work |
| Security | JWT, bcrypt, Helmet, rate limits | Server-side roles and a strict content security policy |
| Quality | Node.js test runner, ESLint, GitHub Actions | No extra test framework |
| Hosting | Render, MongoDB Atlas | Website, API and WebSocket on one address |

## Quick Start

**You need:** Node.js 22.24 or newer, a [MongoDB Atlas](https://www.mongodb.com/atlas)
database, and a [Gemini API key](https://aistudio.google.com/apikey). A
standalone local MongoDB will not work, because the simulator uses
transactions.

**1. Clone and install**

```bash
git clone https://github.com/Ayushb1234/Krickbuzz---Cricket-streaming-Platform.git krikbuzz-live
cd krikbuzz-live

(cd server && npm install)
(cd client && npm install)
```

**2. Configure**

```bash
cp server/.env.example server/.env
```

Fill in `MONGODB_URI`, `JWT_SECRET` and `AI_API_KEY`. The client needs no
settings.

**3. Create the test logins**

```bash
cd server
node ./src/scripts/createTestUsers.js
```

**4. Run it**, with each command in its own terminal

```bash
# Terminal 1, in server/
npm run dev

# Terminal 2, in client/
npm run dev
```

Open **http://localhost:5173**. The match starts by itself.

<details>
<summary><strong>All environment variables</strong></summary>

<br />

| Variable | Required | Purpose |
|---|:---:|---|
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Random secret, at least 32 bytes |
| `AI_API_KEY` | ✅ | AI provider key. Without it, most chat messages cannot be checked |
| `AI_BASE_URL` | ✅ | Gemini, Claude or an OpenAI-compatible API address |
| `AI_MODEL` | ✅ | Such as `gemini-3.5-flash-lite` |
| `AI_TIMEOUT_MS` | | 500 to 8000, default 4000 |
| `AI_COMMENTARY_BALLS` | | `key` for wickets and sixes, `all` for every ball |
| `AI_BACKGROUND_DAILY_LIMIT` | | AI calls a day for commentary and highlights, default 40 |
| `AI_WORKSPACE_ID` | | Only for Claude keys not limited to one workspace |
| `PORT` | | Default 5000 |
| `NODE_ENV` | | `production` serves the built website |
| `CLIENT_URL` | | Allowed website address when the client is hosted separately |
| `JWT_EXPIRES_IN` | | Default `1d` |
| `SIMULATOR_INTERVAL_MS` | | 500 to 2500, default 2000 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | | Used by `createAdmin.js` for a private admin account |
| `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | | Wicket notifications. Off when missing |
| `TRUST_PROXY` | | Number of proxies in front of the server, 3 on Render |
| `PUBLIC_URL` | | Website address. Not needed on Render |

Create the push keys once, in `server/`, and keep them:

```bash
node --input-type=module -e "import { generateVAPIDKeys } from 'web-push'; console.log(generateVAPIDKeys())"
```

Set `VITE_API_URL` and `VITE_WS_URL` in `client/.env` only if the API is
hosted separately.

</details>

<details>
<summary><strong>AI usage and free plans</strong></summary>

<br />

One ball every 2 seconds is about 43,000 balls a day, more than free AI
plans allow. Every ball always gets a commentary line. The two settings
above decide how often the AI picks it, so chat moderation and questions
keep their share of the quota.

| Plan | `AI_COMMENTARY_BALLS` | `AI_BACKGROUND_DAILY_LIMIT` |
|---|---|---|
| Free | `key` | `300` |
| Paid | `all` | `50000` |

Chat text is sent to the AI provider for moderation. To check the
connection, run this in `server/`. It should show `source: 'llm'`:

```bash
node --input-type=module -e "import 'dotenv/config'; import { moderateChat } from './src/ai/moderation.js'; console.log(await moderateChat('I think the next over will be decisive.'));"
```

</details>

<details>
<summary><strong>Problems on Windows</strong></summary>

<br />

If `npm run dev` fails because the folder path contains special
characters such as `&`, start the programs directly:

```bash
# In server/
node --watch ./src/server.js

# In client/
node ./node_modules/vite/bin/vite.js
```

</details>

## API Reference

Protected requests need an `Authorization: Bearer <token>` header.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | `{ email, password, name }` |
| `POST` | `/api/auth/login` | Public | Returns `{ token, user }` |
| `GET` | `/api/auth/me` | Logged in | Current user |
| `GET` | `/api/matches` | Public | All matches |
| `GET` | `/api/matches/:id` | Public | One match |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Every ball after `seq` |
| `POST` | `/api/matches/:id/predictions` | Fan | `{ innings, over, bucket }` |
| `GET` | `/api/matches/:id/predictions` | Logged in | Your latest predictions |
| `GET` | `/api/matches/:id/predictions/window` | Public | Over open for predictions |
| `GET` | `/api/matches/:id/leaderboard` | Public | Top 50 fans |
| `GET` | `/api/matches/:id/chat` | Public | Latest messages |
| `POST` | `/api/matches/:id/chat` | Logged in | `{ text }` |
| `POST` | `/api/matches/:id/ask` | Public | `{ question }` returns `{ answer }` |
| `GET` | `/api/matches/:id/summaries` | Public | Innings highlights |
| `POST` | `/api/matches/:id/simulate` | Admin | Generate one ball now |

<details>
<summary><strong>Status codes and more endpoints</strong></summary>

<br />

| Code | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Missing, invalid or expired token |
| 403 | Logged in, but the wrong role |
| 409 | Email already used, over locked, or already predicted |
| 422 | Chat message blocked by moderation |
| 429 | Too many requests |
| 503 | Chat message could not be checked. Try again |

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/clock` | Public | Server time, used by the load test |
| `GET` | `/api/push/public-key` | Public | Web push public key |
| `POST`, `DELETE` | `/api/push/subscribe` | Logged in | Turn wicket alerts on or off |

</details>

### WebSocket

```text
wss://<host>/ws?matchId=demo&since=105
```

```json
{
  "type": "ball",
  "seq": 106,
  "over": 7,
  "ball": 3,
  "outcome": "four",
  "totalRuns": 4,
  "scoreAfter": { "runs": 45, "wickets": 2, "overs": "6.3", "runRate": 6.92 }
}
```

| `type` | Meaning |
|---|---|
| `ball` | One delivery. `seq` always increases by one |
| `ready` | Missed balls are sent, live balls follow |
| `commentary` | Commentary for a ball that was already sent |
| `leaderboard` | New rankings after an over |
| `chat` | New approved message |
| `innings-summary` | Highlights of a completed innings |

The socket is read-only. All actions use the REST API.

## Testing

Start the server, then run these in `server/`. Commands that begin with a
variable use Git Bash, macOS or Linux syntax.

```bash
# Every unit and contract test
TEST_BASE_URL=http://localhost:5000 npm test

# 50 fans at once, with a latency report
npm run test:load

# Drop a connection and check the replay
TEST_BASE_URL=http://localhost:5000 npm run test:reconnect
```

The suite covers scoring rules, sign-in and roles, prediction races, chat
limits, moderation, grounded AI answers, replay order and 50-client
fan-out. Some tests add demo accounts and messages, so use a development
database.

GitHub Actions is set up to run lint, the build, all tests and the load
test on every push, with a temporary database and no real keys.

### Measured performance

Measured locally with the server limited to **0.1 CPU and 512 MB**,
similar to a small free host. These are not live-link results.

| Scenario | Result |
|---|---|
| 50 fans, 20 balls | 100% delivered, at most 91 ms after saving |
| 50 fans while 10 people sign up | 100% delivered, at most 403 ms after saving |
| Four full-history requests, 43,200 balls | Completed, 187 MB peak memory |

## Deployment

`render.yaml` deploys everything as one service on Render.

1. In MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`.
2. In Render, choose **New → Blueprint** and select this repository.
3. Enter `MONGODB_URI`, `AI_API_KEY` and the three `VAPID_` values.
4. Create the test logins in the same database.
5. Test the live address:

   ```bash
   TEST_BASE_URL=https://YOUR-APP.onrender.com CLIENTS=50 BALLS=20 npm run test:load
   ```

Run only one server per database, or the match plays too fast. Free Render
services sleep after 15 minutes without traffic, so use an uptime monitor
on `/api/health` to keep the match running.

## Project Structure

```text
krikbuzz-live/
├── client/                 React website
│   └── src/
│       ├── components/     Scoreboard, predictions, chat, Ask the Match
│       ├── context/        Logged-in user
│       ├── hooks/          Live connection, offline score, voice input
│       ├── services/       API calls and addresses
│       └── sw.js           Offline app and notifications
├── server/
│   ├── src/
│   │   ├── ai/             AI client, moderation, guardrails, budget
│   │   ├── middleware/     Authentication, roles, rate limits, errors
│   │   ├── models/         User, Match, Ball, Prediction, Chat, Push
│   │   ├── routes/         REST endpoints
│   │   ├── services/       Simulator, scoring, predictions, workers
│   │   └── websocket/      Live hub and replay
│   ├── scripts/            Load test
│   └── tests/              Unit and contract tests
├── docs/images/            Screenshots
├── .github/workflows/      CI
├── ARCHITECTURE.md
└── render.yaml             Deployment
```

## AI Usage Log

**In the product:** chat moderation, picking commentary lines and innings
highlights, and understanding questions.

**While building it:**

| Tool | Used for |
|---|---|
| ChatGPT | Module plans, explanations and the first version of most module code |
| Claude | Integration, testing, bug fixes, deployment setup and documentation |

**Problems found by testing the AI-written code:**

| Problem | Fix |
|---|---|
| The planned AI model had been retired | New provider and request format |
| A returning visitor downloaded a full day of balls | Long absences now load the latest score |
| Requests for a long history crashed a small server | Balls are streamed instead of held in memory |
| Many signups at once delayed live balls | Passwords are hashed one at a time |

## Known Limitations

- One server only. Redis scale-out is planned, not built.
- Cricket rules are simplified. Run-outs, byes and leg-byes are not
  included.
- All balls are kept, so a full replay from ball 0 gets slower over time.
- Rate limits are kept in memory and reset when the server restarts.
- Logging out removes the token from the browser, but it stays valid until
  it expires.

---

<div align="center">

Made by **[Ayush](https://github.com/Ayushb1234)** for India AI Open Round 2

⭐ Star this repository if you like it

</div>

# Architecture

Krikbuzz Live runs as one Node.js service. It serves the React website,
the REST API and the WebSocket from the same address, and runs the ball
simulator and background workers. MongoDB is the only shared state.

## System diagram

```mermaid
flowchart TB
  subgraph Browser
    UI["React app"]
    SW["Service worker<br/>offline app, notifications"]
    LS[("localStorage<br/>score, last 20 balls, seq")]
    UI --- LS
    UI --- SW
  end

  subgraph Server["Node.js service"]
    API["Express REST API<br/>JWT, roles, rate limits"]
    HUB["WebSocket hub<br/>one room per match"]
    SIM["Ball simulator<br/>every 2 seconds"]
    ENG["Scoring engine<br/>pure functions"]
    BUS(["Internal event bus"])
    AIW["AI worker<br/>commentary, highlights"]
    PUSH["Push worker<br/>wickets"]
  end

  DB[("MongoDB<br/>replica set")]
  LLM["AI provider"]
  WP["Browser push services"]

  UI -- "HTTPS" --> API
  UI <-- "WSS /ws" --> HUB
  SIM --> ENG
  SIM -- "1. transaction" --> DB
  SIM -- "2. after commit" --> BUS
  BUS --> HUB
  BUS --> PUSH
  API --> DB
  API -- "moderation, question intent" --> LLM
  API -- "chat events" --> BUS
  HUB -- "replay after seq" --> DB
  AIW -- "balls without commentary" --> DB
  AIW --> LLM
  AIW --> BUS
  PUSH --> WP
  WP --> SW
```

## Life of a ball

```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as MongoDB
  participant H as WebSocket hub
  participant F as Fans
  participant A as AI worker

  S->>S: Scoring engine creates the ball
  S->>D: Transaction: update match, insert ball, score predictions
  D-->>S: Committed
  S->>H: ball event
  H->>F: ball with seq (does not wait for AI)
  A->>D: Find balls without commentary
  A->>A: AI picks a line built from the ball data
  A->>D: Save commentary
  A->>H: commentary event
  H->>F: Commentary for that seq
```

If the transaction fails, nothing is broadcast, so fans never see a ball
that is not stored.

## How a reconnecting fan gets missed balls

```mermaid
sequenceDiagram
  participant F as Fan
  participant H as Hub
  participant D as MongoDB

  F->>H: /ws?matchId=demo&since=105
  H->>H: Join the room first and start holding live balls
  H->>D: Read lastSeq (108), then balls 106 to 108
  Note over H: Ball 109 arrives and is held
  H->>F: 106, 107, 108
  H->>F: 109
  H->>F: ready
  H->>F: 110, 111, ... live
```

- Joining the room before reading the database closes the gap in which a
  ball could be lost.
- `seq` increases by one for every ball and never resets. Both the server
  and the browser ignore duplicates and reconnect if a number is missing.
- The browser stores the score, recent balls and `seq` together, so they
  always match after a refresh.
- After more than 300 missed balls (about 10 minutes), the website loads
  the latest score instead. The API still replays everything for any
  client that asks.

## How the AI is kept from inventing stats

| Feature | What the AI does | What it cannot do |
|---|---|---|
| Commentary | Picks one of three lines the server built from the saved ball | Write text or numbers |
| Innings highlights | Picks three of four facts calculated by MongoDB | Write text or numbers |
| Ask the Match | Chooses one question type from a fixed list | See or produce the answer |
| Chat moderation | Returns allow or block | Reply to the message |

Every AI reply is validated. Anything unexpected falls back to a line
built from the data, or to a refusal. Questions outside the supported
types are refused. Answers are limited to one `seq`, which is returned as
`asOfSeq`, so all numbers in an answer describe the same moment.

If the AI is down, balls, scores, predictions and common questions keep
working. Unchecked chat messages are held back with a 503 instead of
being published.

## Data model

```mermaid
erDiagram
  MATCH ||--o{ BALL : "matchId"
  MATCH ||--o{ PREDICTION : "matchId"
  MATCH ||--o{ CHAT : "matchId"
  MATCH ||--o{ PUSH_SUBSCRIPTION : "matchId"
  USER ||--o{ PREDICTION : "userId"
  USER ||--o{ CHAT : "userId"
  USER ||--o{ PUSH_SUBSCRIPTION : "userId"

  USER {
    string email UK
    string name
    string passwordHash
    string role "fan or admin"
  }
  MATCH {
    string matchId UK
    number cycle
    number innings
    number runs
    number wickets
    number legalBalls
    number lastSeq
    number target
    number predictionVersion
  }
  BALL {
    string matchId
    number seq
    number over
    number ball
    string outcome
    number totalRuns
    boolean isLegal
    object scoreAfter
    string commentary
    object inningsSummary
  }
  PREDICTION {
    ObjectId userId
    number cycle
    number innings
    number over
    string bucket
    string status
    number points
  }
  CHAT {
    ObjectId userId
    string name
    string text
    string moderationSource
  }
  PUSH_SUBSCRIPTION {
    string endpoint UK
    object keys
  }
```

| Rule | Enforced by |
|---|---|
| No duplicate or skipped ball number | Unique index on `matchId, seq`, and an update that expects the previous `lastSeq` |
| One prediction per fan per over | Unique index on `matchId, cycle, innings, over, userId` |
| No prediction after an over starts | Predictions and balls write the same match document in transactions, so one must see the other |
| Points are never added twice | Only `pending` predictions are scored, and points are set, not increased |
| Overs count legal balls only | `legalBalls` is separate from `seq` |

The leaderboard is calculated from predictions, so there is no separate
total that could become wrong.

## Trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| One service for everything | Simple deployment, one address, no cross-origin problems | One server only. The simulator stops if the server sleeps |
| MongoDB transactions for each ball | Score, ball and points always agree | Needs a replica set. Many predictions at the same moment can delay a ball slightly |
| AI chooses from prepared lines | No invented facts | Commentary is less creative |
| Commentary arrives after the ball | A slow AI never delays the score | A short wait before the text appears |
| Block chat when moderation is down | No unchecked message is published | Fans may need to retry |
| JWT in `sessionStorage` | Matches the required Bearer token contract | Readable by injected scripts, reduced by a strict content security policy |
| Rate limits kept in memory | No extra service | Reset on restart, not shared between servers |
| All balls are kept | Complete replay from any `seq` | About 43,000 balls a day. Replay from 0 becomes slow |

## Measured performance

Measured on a local machine with the server limited to 0.1 CPU and
512 MB, similar to a small free host. These are not live-link results.

| Test | Result |
|---|---|
| 50 clients, 20 balls | All delivered. At most 91 ms from save to client |
| 50 clients during 10 signups | All delivered. At most 403 ms from save to client |
| Four full-history requests, 43,200 balls | Completed with a peak of 187 MB |

## What breaks first at 100,000 fans

1. **Fan-out and connections.** One Node.js process cannot hold 100,000
   sockets and send 50,000 messages a second. This breaks first.
2. **Reconnect storms.** If a server restarts, every fan asks MongoDB for
   a replay at the same time.
3. **Predictions.** Each one writes the same match document, so a rush at
   the end of an over creates conflicts.
4. **Moderation.** Chat grows with the number of fans, and so do AI calls.
   Commentary does not, because it is one call per ball for everyone.

The planned next steps, which are not built yet:

- Many WebSocket servers behind a load balancer, with Redis Pub/Sub
  passing each committed ball to all of them.
- The simulator and AI worker as separate single-writer processes.
- The last few hundred balls cached in Redis, with random reconnect
  delays, so replays rarely reach MongoDB.
- Rate limits in Redis, and a queue for predictions.

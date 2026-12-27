import { test } from "node:test";
import assert from "node:assert/strict";

import WebSocket from "ws";

const BASE = process.env.TEST_BASE_URL;

const enabled = Boolean(BASE);

async function request(path, options) {
  const response = await fetch(
    new URL(path, BASE),

    {
      ...options,

      signal: AbortSignal.timeout(15_000),
    }
  );

  return {
    status: response.status,
    body: await response.json(),
  };
}

async function ask(question) {
  return request(
    "/api/matches/demo/ask",

    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        question,
      }),
    }
  );
}

test(
  "Ask API returns a score consistent with its sequence",

  {
    skip: !enabled,
  },

  async () => {
    const response = await ask(
      "What is the current score?"
    );

    assert.equal(
      response.status,
      200
    );

    const answer = response.body;

    assert.equal(
      typeof answer.answer,
      "string"
    );

    assert.ok(
      Number.isInteger(answer.asOfSeq)
    );

    assert.ok(
      answer.asOfSeq > 0,
      "The demo must already contain a delivery"
    );

    const history = await request(
      `/api/matches/demo/balls?since=${answer.asOfSeq - 1}`
    );

    assert.equal(history.status, 200);

    const ball = history.body.balls.find(
      (item) =>
        item.seq === answer.asOfSeq
    );

    assert.ok(ball);

    const actualScore =
      `${ball.scoreAfter.runs}/` +
      `${ball.scoreAfter.wickets}`;

    assert.ok(
      answer.answer.includes(actualScore)
    );
  }
);

test(
  "Ask API rejects empty questions",

  {
    skip: !enabled,
  },

  async () => {
    const response = await ask("");

    assert.equal(
      response.status,
      400
    );
  }
);

test(
  "Ask API refuses unsupported predictions",

  {
    skip: !enabled,
  },

  async () => {
    const response = await ask(
      "Who will win tomorrow?"
    );

    assert.equal(
      response.status,
      200
    );

    assert.equal(
      response.body.intent,
      "unknown"
    );

    assert.match(
      response.body.answer,
      /cannot answer/i
    );
  }
);

function receiveCommentary(since) {
  return new Promise((resolve, reject) => {
    const url = new URL(
      "/ws",
      BASE
    );

    url.protocol =
      url.protocol === "https:"
        ? "wss:"
        : "ws:";

    url.searchParams.set(
      "matchId",
      "demo"
    );

    url.searchParams.set(
      "since",
      String(since)
    );

    const socket = new WebSocket(url);

    const receivedBalls = new Set();

    let finished = false;

    const timer = setTimeout(() => {
      finish(
        new Error(
          "Commentary event was not received in time"
        )
      );
    }, 30_000);

    function finish(error, event) {
      if (finished) {
        return;
      }

      finished = true;

      clearTimeout(timer);

      socket.close();

      if (error) {
        reject(error);
      } else {
        resolve(event);
      }
    }

    socket.on(
      "message",

      (raw) => {
        try {
          const event = JSON.parse(
            raw.toString()
          );

          if (
            event.type === "ball" &&
            event.seq > since
          ) {
            receivedBalls.add(event.seq);
          }

          if (
            event.type === "commentary" &&
            receivedBalls.has(event.seq)
          ) {
            finish(null, event);
          }
        } catch (error) {
          finish(error);
        }
      }
    );

    socket.on("error", (error) => {
      finish(error);
    });

    socket.on("close", () => {
      if (!finished) {
        finish(
          new Error(
            "Socket closed before commentary arrived"
          )
        );
      }
    });
  });
}

test(
  "WebSocket commentary matches persisted database data",

  {
    skip: !enabled,
    timeout: 50_000,
  },

  async () => {
    const response = await request(
      "/api/matches/demo"
    );

    assert.equal(
      response.status,
      200
    );

    const match =
      response.body.match ??
      response.body;

    assert.ok(
      Number.isInteger(match.lastSeq)
    );

    const event =
      await receiveCommentary(
        match.lastSeq
      );

    assert.equal(
      event.type,
      "commentary"
    );

    assert.ok(
      event.commentary.length > 0
    );

    assert.ok(
      ["llm", "fallback"].includes(
        event.commentarySource
      )
    );

    const history = await request(
      `/api/matches/demo/balls?since=${event.seq - 1}`
    );

    assert.equal(history.status, 200);

    const ball = history.body.balls.find(
      (item) => item.seq === event.seq
    );

    assert.ok(ball);

    assert.equal(
      ball.commentary,
      event.commentary
    );

    assert.equal(
      ball.commentarySource,
      event.commentarySource
    );
  }
);

test(
  "Completed innings summaries contain three highlights",

  {
    skip: !enabled,
  },

  async (t) => {
    const response = await request(
      "/api/matches/demo/summaries"
    );

    assert.equal(
      response.status,
      200
    );

    assert.ok(
      Array.isArray(
        response.body.summaries
      )
    );

    if (!response.body.summaries.length) {
      t.skip(
        "Wait until the demo completes an innings"
      );

      return;
    }

    for (const summary of response.body.summaries) {
      assert.equal(
        summary.highlights.length,
        3
      );

      assert.ok(
        Number.isInteger(summary.seq)
      );

      assert.ok(
        ["llm", "fallback"].includes(
          summary.source
        )
      );
    }
  }
);

import test from "node:test";

import assert from "node:assert/strict";

import {
  randomUUID,
} from "node:crypto";

import {
  setTimeout as delay,
} from "node:timers/promises";

import WebSocket from "ws";

const BASE_URL = (
  process.env.TEST_BASE_URL ||
  "http://localhost:5000"
).replace(/\/$/, "");

const request = async (
  path,

  method = "GET",

  body,

  token
) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  const response = await fetch(
    `${BASE_URL}${path}`,

    {
      method,

      headers,

      signal:
        AbortSignal.timeout(15000),

      ...(body
        ? {
            body: JSON.stringify(
              body
            ),
          }
        : {}),
    }
  );

  return {
    status: response.status,

    data: await response.json(),
  };
};

const createFan = async (name) => {
  const result = await request(
    "/api/auth/signup",

    "POST",

    {
      name,

      email:
        `chat-${randomUUID()}@example.com`,

      password:
        "TestPassword123",
    }
  );

  assert.equal(
    result.status,
    201
  );

  return result.data;
};

const waitUntil = async (
  condition,

  timeoutMs
) => {
  const deadline =
    Date.now() + timeoutMs;

  while (
    Date.now() < deadline
  ) {
    if (condition()) {
      return;
    }

    await delay(100);
  }

  throw new Error(
    "Timed out waiting for chat WebSocket event"
  );
};

test(
  "Chat authentication, moderation, rate limiting and broadcasting",

  {
    timeout: 60000,
  },

  async () => {
    let socket;

    try {
      const fanA =
        await createFan(
          "Chat Test Fan A"
        );

      const fanB =
        await createFan(
          "Chat Test Fan B"
        );

      // Unauthorized chat submission
      const unauthorized =
        await request(
          "/api/matches/demo/chat",

          "POST",

          {
            text: "Hello",
          }
        );

      assert.equal(
        unauthorized.status,

        401
      );

      // Connect to the live WebSocket hub
      const match = await request(
        "/api/matches/demo"
      );

      assert.equal(
        match.status,

        200
      );

      const url = new URL(
        "/ws",

        BASE_URL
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

        String(
          match.data.match.lastSeq
        )
      );

      let ready = false;

      const received =
        new Set();

      socket = new WebSocket(
        url.toString()
      );

      socket.on("error", () => {
        // The ready/event checks below
        // will fail if connection fails.
      });

      socket.on("message", (raw) => {
        const event = JSON.parse(
          raw.toString()
        );

        if (event.type === "ready") {
          ready = true;
        }

        if (event.type === "chat") {
          received.add(
            event.message.id
          );
        }
      });

      await waitUntil(
        () => ready,

        15000
      );

      // Abusive message must return 422
      const abusive =
        await request(
          "/api/matches/demo/chat",

          "POST",

          {
            text: "You are an idiot",
          },

          fanA.token
        );

      assert.equal(
        abusive.status,

        422
      );

      // Six concurrent valid submissions
      // from a fresh fan account
      const results =
        await Promise.all(
          Array.from(
            {
              length: 6,
            },

            () =>
              request(
                "/api/matches/demo/chat",

                "POST",

                {
                  text: "Great shot!",
                },

                fanB.token
              )
          )
        );

      const accepted =
        results.filter(
          (result) =>
            result.status === 201
        );

      const limited =
        results.filter(
          (result) =>
            result.status === 429
        );

      assert.equal(
        accepted.length,

        5
      );

      assert.equal(
        limited.length,

        1
      );

      const acceptedIds =
        accepted.map(
          (result) =>
            result.data.message.id
        );

      // All accepted messages must reach
      // the WebSocket subscriber
      await waitUntil(
        () =>
          acceptedIds.every(
            (id) => received.has(id)
          ),

        10000
      );

      // Fan A has a separate quota
      const independent =
        await request(
          "/api/matches/demo/chat",

          "POST",

          {
            text: "What a match!",
          },

          fanA.token
        );

      assert.equal(
        independent.status,

        201
      );

      // Accepted messages must also be persistent
      const history =
        await request(
          "/api/matches/demo/chat?limit=100"
        );

      assert.equal(
        history.status,

        200
      );

      for (const id of acceptedIds) {
        assert.ok(
          history.data.messages.some(
            (message) =>
              message.id === id
          )
        );
      }

      // Rejected message must not exist in history
      const abusiveStored =
        history.data.messages.some(
          (message) =>
            message.userId ===
              fanA.user.id &&

            message.text ===
              "You are an idiot"
        );

      assert.equal(
        abusiveStored,

        false
      );

      console.log(
        "JWT authentication passed"
      );

      console.log(
        "Abuse rejection: HTTP 422"
      );

      console.log(
        "Five accepted and one HTTP 429"
      );

      console.log(
        "Per-user rate limiting passed"
      );

      console.log(
        "WebSocket chat delivery passed"
      );

      console.log(
        "Chat persistence passed"
      );
    } finally {
      socket?.terminate();
    }
  }
);

import test from "node:test";

import assert from "node:assert/strict";

import {
  setTimeout as delay,
} from "node:timers/promises";

import WebSocket from "ws";

const BASE_URL = (
  process.env.TEST_BASE_URL ||
  "http://localhost:5000"
).replace(/\/$/, "");

const CLIENT_COUNT = 50;

const BALL_COUNT = 4;

const getSequence = async () => {
  const response = await fetch(
    `${BASE_URL}/api/matches/demo`,
    {
      signal: AbortSignal.timeout(5000),
    }
  );

  assert.equal(response.status, 200);

  const data = await response.json();

  return data.match.lastSeq;
};

const createSocketUrl = (since) => {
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
    String(since)
  );

  return url.toString();
};

const waitUntil = async (
  condition,
  timeoutMs,
  errorMessage
) => {
  const deadline =
    Date.now() + timeoutMs;

  while (
    Date.now() < deadline
  ) {
    if (await condition()) {
      return;
    }

    await delay(100);
  }

  throw new Error(errorMessage);
};

const openClient = (since) => {
  const ws = new WebSocket(
    createSocketUrl(since)
  );

  const client = {
    ws,

    ready: false,

    lastSeq: since,

    received: new Map(),

    live: new Map(),

    errors: [],

    intentionalClose: false,
  };

  ws.on("message", (raw) => {
    const receivedAt = Date.now();

    try {
      const message = JSON.parse(
        raw.toString()
      );

      if (message.type === "ready") {
        if (
          message.lastSeq !==
          client.lastSeq
        ) {
          client.errors.push(
            "Ready checkpoint mismatch"
          );
        }

        client.ready = true;

        return;
      }

      if (message.type !== "ball") {
        return;
      }

      const expected =
        client.lastSeq + 1;

      if (message.seq !== expected) {
        client.errors.push(
          `Expected ${expected}, received ${message.seq}`
        );

        return;
      }

      client.lastSeq = message.seq;

      const record = {
        receivedAt,
        publishedAt: message.publishedAt,
      };

      client.received.set(
        message.seq,
        record
      );

      if (
        client.ready &&
        !message.replay
      ) {
        client.live.set(
          message.seq,
          record
        );
      }
    } catch (error) {
      client.errors.push(
        error.message
      );
    }
  });

  ws.on("error", (error) => {
    client.errors.push(error.message);
  });

  ws.on("close", () => {
    if (!client.intentionalClose) {
      client.errors.push(
        "Unexpected socket closure"
      );
    }
  });

  return client;
};

test(
  "50-client fan-out and reconnect replay",

  {
    timeout: 60000,
  },

  async () => {
    const allClients = [];

    try {
      const baseline = await getSequence();

      // Connect 50 fans simultaneously
      for (
        let i = 0;
        i < CLIENT_COUNT;
        i++
      ) {
        allClients.push(
          openClient(baseline)
        );
      }

      const clients = [
        ...allClients,
      ];

      await waitUntil(
        () => clients.every(
          (client) => client.ready
        ),

        15000,

        "Not all clients became ready"
      );

      console.log(
        `${CLIENT_COUNT} clients connected successfully`
      );

      const startSeq = Math.max(
        ...clients.map(
          (client) => client.lastSeq
        )
      );

      const expectedSequences =
        Array.from(
          {
            length: BALL_COUNT,
          },

          (_, index) =>
            startSeq + index + 1
        );

      await waitUntil(
        () => clients.every(
          (client) =>
            expectedSequences.every(
              (seq) =>
                client.live.has(seq)
            )
        ),

        15000,

        "Clients missed one or more live balls"
      );

      const latencies = [];

      const arrivalSpreads = [];

      for (
        const seq of expectedSequences
      ) {
        const arrivalTimes = [];

        for (const client of clients) {
          const message =
            client.live.get(seq);

          assert.ok(
            message,
            `Missing sequence ${seq}`
          );

          assert.equal(
            typeof message.publishedAt,
            "number"
          );

          latencies.push(
            message.receivedAt -
            message.publishedAt
          );

          arrivalTimes.push(
            message.receivedAt
          );
        }

        arrivalSpreads.push(
          Math.max(...arrivalTimes) -
          Math.min(...arrivalTimes)
        );
      }

      const maxLatency = Math.max(
        ...latencies
      );

      const minLatency = Math.min(
        ...latencies
      );

      const averageLatency =
        latencies.reduce(
          (sum, value) => sum + value,
          0
        ) / latencies.length;

      console.log(
        `Live deliveries received: ${latencies.length}`
      );

      console.log(
        `Average latency: ${averageLatency.toFixed(2)}ms`
      );

      console.log(
        `Maximum latency: ${maxLatency}ms`
      );

      console.log(
        `Maximum fan-out spread: ${Math.max(...arrivalSpreads)}ms`
      );

      assert.ok(
        minLatency >= -250,
        "Server and client clocks may be out of sync"
      );

      assert.ok(
        maxLatency <= 1000,
        "Delivery latency exceeded 1 second"
      );

      assert.ok(
        clients.every(
          (client) =>
            client.errors.length === 0
        ),

        JSON.stringify(
          clients.flatMap(
            (client) => client.errors
          )
        )
      );

      // Disconnect one client
      const disconnected = clients[0];

      const lastReceived =
        disconnected.lastSeq;

      disconnected.intentionalClose = true;

      disconnected.ws.terminate();

      console.log(
        `Disconnected client at seq ${lastReceived}`
      );

      // Let the simulator produce missed deliveries
      await waitUntil(
        async () =>
          (await getSequence()) >=
          lastReceived + 2,

        15000,

        "Simulator did not produce missed balls"
      );

      const cutoff = await getSequence();

      // Reconnect using the saved checkpoint
      const recovered = openClient(
        lastReceived
      );

      allClients.push(recovered);

      await waitUntil(
        () => recovered.ready,

        15000,

        "Reconnect replay did not complete"
      );

      for (
        let seq = lastReceived + 1;
        seq <= cutoff;
        seq++
      ) {
        assert.ok(
          recovered.received.has(seq),

          `Replay missed sequence ${seq}`
        );
      }

      assert.equal(
        recovered.errors.length,
        0
      );

      assert.ok(
        clients.slice(1).every(
          (client) =>
            client.errors.length === 0
        )
      );

      console.log(
        `Replay recovered through seq ${cutoff}`
      );

      console.log(
        "No duplicate or out-of-order delivery detected"
      );
    } finally {
      for (const client of allClients) {
        client.intentionalClose = true;

        client.ws.terminate();
      }
    }
  }
);

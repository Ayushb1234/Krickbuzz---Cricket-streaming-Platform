import WebSocket from "ws";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

export const sleep = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, ms)
  );

export async function getJSON(base, path) {
  const response = await fetch(
    new URL(path, base),

    {
      cache: "no-store",

      signal: AbortSignal.timeout(15_000),
    }
  );

  assert.ok(
    response.ok,
    `${path} returned HTTP ${response.status}`
  );

  return response.json();
}

export async function getMatchSnapshot(base) {
  const response = await getJSON(
    base,
    "/api/matches/demo"
  );

  const match = response.match ?? response;

  assert.ok(
    Number.isInteger(match.lastSeq),
    "Missing integer lastSeq"
  );

  return match;
}

export async function calibrateClock(base) {
  const samples = [];

  for (let i = 0; i < 5; i++) {
    const startedAt = Date.now();

    const response = await getJSON(
      base,
      "/api/clock"
    );

    const endedAt = Date.now();

    assert.ok(
      Number.isFinite(response.now)
    );

    const rtt = endedAt - startedAt;

    const midpoint =
      (startedAt + endedAt) / 2;

    samples.push({
      rtt,

      offset: response.now - midpoint,
    });

    await sleep(50);
  }

  samples.sort(
    (a, b) => a.rtt - b.rtt
  );

  // Use the lowest round-trip sample.
  return samples[0];
}

export function openProbe(
  base,
  since,
  name = "client"
) {
  const url = new URL("/ws", base);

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

  const state = {
    name,
    socket,
    ready: false,
    lastSeq: since,
    frames: new Map(),
    beforeReady: new Set(),
    error: null,
    closing: false,
  };

  socket.on("message", (raw) => {
    const receivedAt = Date.now();
    const monotonicTime = performance.now();

    try {
      const event = JSON.parse(
        raw.toString()
      );

      if (event.type === "ready") {
        state.ready = true;
        return;
      }

      if (event.type !== "ball") {
        return;
      }

      assert.ok(
        Number.isInteger(event.seq),

        `${name}: invalid sequence`
      );

      assert.equal(
        event.seq,
        state.lastSeq + 1,

        `${name}: gap or duplicate delivery`
      );

      state.lastSeq = event.seq;

      if (!state.ready) {
        state.beforeReady.add(event.seq);
      }

      state.frames.set(event.seq, {
        event,
        receivedAt,
        monotonicTime,
      });
    } catch (error) {
      state.error = error;
    }
  });

  socket.on("error", (error) => {
    if (!state.closing) {
      state.error = error;
    }
  });

  socket.on("close", () => {
    if (!state.closing) {
      state.error = new Error(
        `${name}: unexpected disconnect`
      );
    }
  });

  return state;
}

export function closeProbe(probe) {
  probe.closing = true;

  // Simulate an abrupt network interruption.
  if (
    probe.socket.readyState !== WebSocket.CLOSED
  ) {
    probe.socket.terminate();
  }
}

export async function waitUntil(
  condition,
  probes = [],
  timeout = 60_000
) {
  const startedAt = Date.now();

  while (
    Date.now() - startedAt < timeout
  ) {
    for (const probe of probes) {
      if (probe.error) {
        throw probe.error;
      }
    }

    if (condition()) {
      return;
    }

    await sleep(50);
  }

  throw new Error(
    "Timed out waiting for expected events"
  );
}

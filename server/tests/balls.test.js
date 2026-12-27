import test from "node:test";

import assert from "node:assert/strict";

import {
  setTimeout as delay,
} from "node:timers/promises";

const BASE_URL =
  process.env.TEST_BASE_URL ||
  "http://localhost:5000";

const getJSON = async (path) => {
  const response = await fetch(
    `${BASE_URL}${path}`,
    {
      signal: AbortSignal.timeout(5000),
    }
  );

  return {
    status: response.status,
    data: await response.json(),
  };
};

test("Continuous simulation and ordered replay", async () => {
  const initial = await getJSON(
    "/api/matches/demo"
  );

  assert.equal(initial.status, 200);

  const since = initial.data.match.lastSeq;

  let balls = [];

  for (let attempt = 0; attempt < 6; attempt++) {
    await delay(1500);

    const replay = await getJSON(
      `/api/matches/demo/balls?since=${since}`
    );

    assert.equal(replay.status, 200);

    balls = replay.data.balls;

    if (balls.length >= 2) {
      break;
    }
  }

  assert.ok(
    balls.length >= 2,
    "Simulator should generate new balls"
  );

  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];

    assert.equal(
      ball.seq,
      since + i + 1
    );

    assert.equal(
      ball.totalRuns,
      ball.batterRuns + ball.extraRuns
    );

    assert.equal(
      ball.legalBallsAfter -
      ball.legalBallsBefore,
      ball.isLegal ? 1 : 0
    );
  }
});

test("Invalid since value is rejected", async () => {
  const result = await getJSON(
    "/api/matches/demo/balls?since=-1"
  );

  assert.equal(result.status, 400);
});

test("Unknown match returns 404", async () => {
  const result = await getJSON(
    "/api/matches/not-found/balls?since=0"
  );

  assert.equal(result.status, 404);
});

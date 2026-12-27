import test from "node:test";

import assert from "node:assert/strict";

import {
  getRunsBucket,
  scorePrediction,
  getPredictionWindow,
} from "../src/services/predictionRules.js";

const createMatch = (overrides = {}) => ({
  matchId: "demo",

  status: "live",

  cycle: 1,

  innings: 1,

  legalBalls: 0,

  overRuns: 0,

  maxOvers: 20,

  inningsComplete: false,

  ...overrides,
});

test("Runs are correctly mapped to buckets", () => {
  assert.equal(getRunsBucket(0), "0-5");

  assert.equal(getRunsBucket(5), "0-5");

  assert.equal(getRunsBucket(6), "6-10");

  assert.equal(getRunsBucket(10), "6-10");

  assert.equal(getRunsBucket(11), "11+");

  assert.equal(getRunsBucket(20), "11+");
});

test("Correct prediction gives 10 points", () => {
  assert.equal(
    scorePrediction("6-10", "6-10"),

    10
  );
});

test("Adjacent prediction gives 3 points", () => {
  assert.equal(
    scorePrediction("0-5", "6-10"),

    3
  );

  assert.equal(
    scorePrediction("11+", "6-10"),

    3
  );
});

test("Non-adjacent prediction gives zero points", () => {
  assert.equal(
    scorePrediction("0-5", "11+"),

    0
  );
});

test("First over is initially open", () => {
  const window =
    getPredictionWindow(
      createMatch()
    );

  assert.equal(window.open, true);

  assert.equal(window.over, 1);
});

test("Started over locks first-over predictions", () => {
  const window =
    getPredictionWindow(
      createMatch({
        legalBalls: 1,
      })
    );

  assert.equal(window.over, 2);
});

test("Wide starts over without legal ball", () => {
  const window =
    getPredictionWindow(
      createMatch({
        legalBalls: 0,

        overRuns: 1,
      })
    );

  assert.equal(window.over, 2);
});

test("Completed over opens the next over", () => {
  const window =
    getPredictionWindow(
      createMatch({
        legalBalls: 6,

        overRuns: 0,
      })
    );

  assert.equal(window.over, 2);
});

test("No future over during final over", () => {
  const window =
    getPredictionWindow(
      createMatch({
        legalBalls: 115,
      })
    );

  assert.equal(window.open, false);
});

test("End of first innings opens second innings", () => {
  const window =
    getPredictionWindow(
      createMatch({
        innings: 1,

        inningsComplete: true,
      })
    );

  assert.equal(window.cycle, 1);

  assert.equal(window.innings, 2);

  assert.equal(window.over, 1);
});

test("End of match opens next demo cycle", () => {
  const window =
    getPredictionWindow(
      createMatch({
        innings: 2,

        inningsComplete: true,
      })
    );

  assert.equal(window.cycle, 2);

  assert.equal(window.innings, 1);

  assert.equal(window.over, 1);
});

test("Invalid prediction buckets are rejected", () => {
  assert.throws(
    () => scorePrediction(
      "invalid",
      "0-5"
    )
  );
});

test("Non-live matches do not accept predictions", () => {
  const window =
    getPredictionWindow(
      createMatch({
        status: "completed",
      })
    );

  assert.equal(window.open, false);
});

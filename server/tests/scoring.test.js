import test from "node:test";

import assert from "node:assert/strict";

import {
  createDelivery,
  formatOvers,
  calculateRunRate,
} from "../src/services/scoring.js";

const createMatch = (overrides = {}) => ({
  matchId: "demo",

  teamA: "India",
  teamB: "Australia",

  battingTeam: "India",
  bowlingTeam: "Australia",

  cycle: 1,
  innings: 1,

  runs: 0,
  wickets: 0,
  legalBalls: 0,
  lastSeq: 0,

  maxOvers: 20,
  target: null,

  firstInningsRuns: null,

  overRuns: 0,

  strikerIndex: 0,
  nonStrikerIndex: 1,
  nextBatterIndex: 2,

  freeHit: false,
  inningsComplete: false,
  matchComplete: false,

  ...overrides,
});

test("Four runs correctly update score", () => {
  const match = createMatch();

  const result = createDelivery(
    match,
    "four"
  );

  assert.equal(result.nextState.runs, 4);

  assert.equal(result.nextState.legalBalls, 1);

  assert.equal(result.ballData.seq, 1);
});

test("Wide adds run without legal ball", () => {
  const result = createDelivery(
    createMatch(),
    "wide"
  );

  assert.equal(result.nextState.runs, 1);

  assert.equal(result.nextState.legalBalls, 0);

  assert.equal(result.ballData.isLegal, false);

  assert.equal(result.ballData.seq, 1);
});

test("No-ball creates a free hit", () => {
  const result = createDelivery(
    createMatch(),
    "no_ball"
  );

  assert.equal(result.nextState.runs, 1);

  assert.equal(result.nextState.legalBalls, 0);

  assert.equal(result.nextState.freeHit, true);
});

test("Bowler wicket is blocked on free hit", () => {
  const match = createMatch({
    freeHit: true,
  });

  const result = createDelivery(
    match,
    "wicket"
  );

  assert.equal(result.nextState.wickets, 0);

  assert.equal(result.ballData.wicket, false);

  assert.equal(result.nextState.freeHit, false);
});

test("Wicket increases wicket count", () => {
  const result = createDelivery(
    createMatch(),
    "wicket"
  );

  assert.equal(result.nextState.wickets, 1);

  assert.equal(result.nextState.strikerIndex, 2);
});

test("Single rotates strike", () => {
  const result = createDelivery(
    createMatch(),
    "single"
  );

  assert.equal(result.nextState.strikerIndex, 1);

  assert.equal(
    result.nextState.nonStrikerIndex,
    0
  );
});

test("Six legal balls complete an over", () => {
  const match = createMatch({
    legalBalls: 5,
    runs: 7,
    overRuns: 7,
  });

  const result = createDelivery(
    match,
    "four"
  );

  assert.equal(result.ballData.overComplete, true);

  assert.equal(result.ballData.overRuns, 11);

  assert.equal(result.nextState.overRuns, 0);

  assert.equal(
    result.ballData.scoreAfter.overs,
    "1.0"
  );
});

test("Extra delivery does not complete over", () => {
  const match = createMatch({
    legalBalls: 5,
  });

  const result = createDelivery(
    match,
    "wide"
  );

  assert.equal(
    result.ballData.overComplete,
    false
  );

  assert.equal(result.nextState.legalBalls, 5);
});

test("Overs formatting is correct", () => {
  assert.equal(formatOvers(29), "4.5");

  assert.equal(formatOvers(30), "5.0");

  assert.equal(formatOvers(120), "20.0");
});

test("Run rate uses legal deliveries", () => {
  assert.equal(
    calculateRunRate(42, 30),
    8.4
  );

  assert.equal(
    calculateRunRate(0, 0),
    0
  );
});

test("Innings ends after maximum overs", () => {
  const match = createMatch({
    legalBalls: 119,
    runs: 150,
  });

  const result = createDelivery(
    match,
    "four"
  );

  assert.equal(
    result.nextState.inningsComplete,
    true
  );

  assert.equal(
    result.nextState.firstInningsRuns,
    154
  );
});

test("Second innings begins with correct target", () => {
  const match = createMatch({
    inningsComplete: true,
    runs: 160,
    firstInningsRuns: 160,
    lastSeq: 125,
  });

  const result = createDelivery(
    match,
    "single"
  );

  assert.equal(result.nextState.innings, 2);

  assert.equal(result.nextState.target, 161);

  assert.equal(
    result.nextState.battingTeam,
    "Australia"
  );

  assert.equal(result.nextState.runs, 1);

  assert.equal(result.ballData.seq, 126);
});

test("Successful chase completes match", () => {
  const match = createMatch({
    innings: 2,
    target: 151,
    runs: 150,
    battingTeam: "Australia",
    bowlingTeam: "India",
  });

  const result = createDelivery(
    match,
    "single"
  );

  assert.equal(
    result.nextState.matchComplete,
    true
  );
});

test("Next demo cycle preserves global sequence", () => {
  const match = createMatch({
    innings: 2,
    inningsComplete: true,
    matchComplete: true,
    lastSeq: 250,
    cycle: 1,
  });

  const result = createDelivery(
    match,
    "four"
  );

  assert.equal(result.nextState.cycle, 2);

  assert.equal(result.nextState.innings, 1);

  assert.equal(result.nextState.runs, 4);

  assert.equal(result.ballData.seq, 251);
});

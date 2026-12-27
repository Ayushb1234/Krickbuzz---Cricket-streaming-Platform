import test from "node:test";

import assert from "node:assert/strict";

import {
  createAIBudget,
} from "../src/ai/budget.js";

test("Background AI calls stop when the budget is used", () => {
  const budget = createAIBudget({
    dailyLimit: 40,

    clock: () => 0,
  });

  const allowed = Array.from(
    { length: 20 },

    () => budget.take()
  ).filter(Boolean);

  assert.equal(allowed.length, 5);
});

test("A full day never exceeds the limit plus one burst", () => {
  let now = 0;

  const budget = createAIBudget({
    dailyLimit: 40,

    clock: () => now,
  });

  let calls = 0;

  // One ball every two seconds for 24 hours
  for (let i = 0; i < 43200; i++) {
    now += 2000;

    if (budget.take()) {
      calls += 1;
    }
  }

  assert.ok(calls >= 40);

  assert.ok(calls <= 45);
});

test("Reserved calls are kept for innings summaries", () => {
  const budget = createAIBudget({
    dailyLimit: 40,

    clock: () => 0,
  });

  while (budget.take(1)) {
    // Commentary uses everything except the reserve
  }

  assert.equal(budget.take(1), false);

  assert.equal(budget.take(), true);
});

test("A failing provider is paused for one minute", () => {
  let now = 0;

  const budget = createAIBudget({
    dailyLimit: 40,

    clock: () => now,
  });

  budget.reportFailure();

  assert.equal(budget.take(), false);

  now = 60000;

  assert.equal(budget.take(), true);
});

test("A zero limit turns background AI off", () => {
  const budget = createAIBudget({
    dailyLimit: 0,

    clock: () => 0,
  });

  assert.equal(budget.take(), false);
});

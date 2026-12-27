import test from "node:test";

import assert from "node:assert/strict";

import {
  createSlidingWindowLimiter,
} from "../src/utils/slidingWindow.js";

test("First five requests are allowed", () => {
  const limiter =
    createSlidingWindowLimiter({
      limit: 5,

      windowMs: 10000,

      clock: () => 0,
    });

  for (let i = 0; i < 5; i++) {
    const result =
      limiter.consume("fan-1");

    assert.equal(
      result.allowed,

      true
    );
  }
});

test("Sixth request is rate limited", () => {
  const limiter =
    createSlidingWindowLimiter({
      limit: 5,

      windowMs: 10000,

      clock: () => 0,
    });

  for (let i = 0; i < 5; i++) {
    limiter.consume("fan-1");
  }

  const blocked =
    limiter.consume("fan-1");

  assert.equal(
    blocked.allowed,

    false
  );

  assert.equal(
    blocked.retryAfterMs,

    10000
  );
});

test("Different users have separate quotas", () => {
  const limiter =
    createSlidingWindowLimiter({
      limit: 5,

      windowMs: 10000,

      clock: () => 0,
    });

  for (let i = 0; i < 5; i++) {
    limiter.consume("fan-1");
  }

  assert.equal(
    limiter.consume("fan-1").allowed,

    false
  );

  assert.equal(
    limiter.consume("fan-2").allowed,

    true
  );
});

test("Quota recovers after ten seconds", () => {
  let now = 0;

  const limiter =
    createSlidingWindowLimiter({
      limit: 5,

      windowMs: 10000,

      clock: () => now,
    });

  for (let i = 0; i < 5; i++) {
    limiter.consume("fan-1");
  }

  now = 5000;

  assert.equal(
    limiter.consume("fan-1").allowed,

    false
  );

  now = 10000;

  assert.equal(
    limiter.consume("fan-1").allowed,

    true
  );
});

test("Rolling window removes only expired submissions", () => {
  let now = 0;

  const limiter =
    createSlidingWindowLimiter({
      limit: 5,

      windowMs: 10000,

      clock: () => now,
    });

  for (let i = 0; i < 5; i++) {
    now = i * 1000;

    limiter.consume("fan-1");
  }

  now = 9000;

  assert.equal(
    limiter.consume("fan-1").allowed,

    false
  );

  now = 10000;

  assert.equal(
    limiter.consume("fan-1").allowed,

    true
  );

  assert.equal(
    limiter.consume("fan-1").allowed,

    false
  );
});

import test from "node:test";

import assert from "node:assert/strict";

import {
  normalizeEndpoint,
  validatePushSubscription,
} from "../src/services/push.service.js";

const keys = {
  p256dh: Buffer.concat([
    Buffer.from([4]),
    Buffer.alloc(64, 1),
  ]).toString("base64url"),

  auth: Buffer.alloc(16, 1).toString("base64url"),
};

test("Real browser push services are accepted", () => {
  const endpoint =
    "https://fcm.googleapis.com/fcm/send/abc";

  assert.deepEqual(
    validatePushSubscription({ endpoint, keys }),

    { endpoint, keys }
  );
});

test("Other addresses are never contacted", () => {
  const blocked = [
    "https://example.com/push",
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.evil.test/x",
    "https://user:pass@fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://127.0.0.1/x",
    "not a url",
    null,
  ];

  for (const endpoint of blocked) {
    assert.equal(normalizeEndpoint(endpoint), null);
  }
});

test("Invalid browser keys are rejected", () => {
  assert.equal(
    validatePushSubscription({
      endpoint:
        "https://fcm.googleapis.com/fcm/send/abc",

      keys: { ...keys, auth: "short" },
    }),

    null
  );
});

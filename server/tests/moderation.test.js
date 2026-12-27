import test from "node:test";

import assert from "node:assert/strict";

import {
  moderateChat,
} from "../src/ai/moderation.js";

test("Local rules block obvious abuse", async () => {
  let aiCalled = false;

  const result = await moderateChat(
    "You are an idiot",

    {
      complete: async () => {
        aiCalled = true;

        return {
          allow: true,
        };
      },
    }
  );

  assert.equal(
    result.decision,
    "block"
  );

  assert.equal(
    result.source,
    "local"
  );

  assert.equal(
    aiCalled,
    false
  );
});

test("LLM allows normal cricket discussion", async () => {
  const result = await moderateChat(
    "I think India can chase this target.",

    {
      complete: async () => ({
        allow: true,
      }),
    }
  );

  assert.equal(
    result.decision,
    "allow"
  );

  assert.equal(
    result.source,
    "llm"
  );
});

test("LLM can block abuse missed by local rules", async () => {
  const result = await moderateChat(
    "Nobody here deserves any respect.",

    {
      complete: async () => ({
        allow: false,
      }),
    }
  );

  assert.equal(
    result.decision,
    "block"
  );

  assert.equal(
    result.source,
    "llm"
  );
});

test("Known safe phrase uses restricted fallback", async () => {
  const result = await moderateChat(
    "Great shot!",

    {
      complete: async () => {
        throw new Error(
          "Provider unavailable"
        );
      },
    }
  );

  assert.equal(
    result.decision,
    "allow"
  );

  assert.equal(
    result.source,
    "fallback"
  );
});

test("Unknown message is not allowed on moderation failure", async () => {
  const result = await moderateChat(
    "Some unverified text",

    {
      complete: async () => {
        throw new Error(
          "Provider timeout"
        );
      },
    }
  );

  assert.equal(
    result.decision,
    "unavailable"
  );
});

test("Invalid AI output does not bypass moderation", async () => {
  const result = await moderateChat(
    "Unverified message",

    {
      complete: async () => ({
        allow: "yes",
      }),
    }
  );

  assert.equal(
    result.decision,
    "unavailable"
  );
});

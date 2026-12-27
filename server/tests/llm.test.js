import test from "node:test";

import assert from "node:assert/strict";

import {
  completeJSON,
} from "../src/ai/llm.js";

import {
  moderateChat,
} from "../src/ai/moderation.js";

// Replaces the network, so no real AI call is made.
const callWith = async (t, env, reply, status = 200) => {
  const names = [
    "AI_BASE_URL",
    "AI_MODEL",
    "AI_API_KEY",
    "AI_WORKSPACE_ID",
  ];

  const saved = names.map((name) => process.env[name]);

  t.after(() => {
    names.forEach((name, index) => {
      if (saved[index] === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = saved[index];
      }
    });
  });

  delete process.env.AI_WORKSPACE_ID;

  Object.assign(process.env, {
    AI_API_KEY: "test-key",
    ...env,
  });

  let sent;

  t.mock.method(globalThis, "fetch", async (url, options) => {
    sent = {
      url,
      headers: options.headers,
      body: JSON.parse(options.body),
    };

    return new Response(JSON.stringify(reply), { status });
  });

  const run = () =>
    completeJSON({
      system: "Return JSON",
      user: "Hello",
      maxTokens: 60,
    });

  return { run, getSent: () => sent };
};

const claude = {
  AI_BASE_URL: "https://api.anthropic.com/v1/",
  AI_MODEL: "claude-haiku-5-5",
};

test("Claude requests use the Messages API", async (t) => {
  const { run, getSent } = await callWith(t, claude, {
    content: [
      { type: "text", text: '```json\n{"allow": true}\n```' },
    ],
  });

  assert.deepEqual(await run(), { allow: true });

  const { url, body, headers } = getSent();

  assert.equal(url, "https://api.anthropic.com/v1/messages");

  assert.equal(body.system, "Return JSON");

  // Current Claude models reject these fields
  assert.equal("temperature" in body, false);

  assert.equal("response_format" in body, false);

  assert.deepEqual(body.thinking, { type: "disabled" });

  assert.equal("anthropic-workspace-id" in headers, false);
});

test("Claude models with permanent thinking are supported", async (t) => {
  const { run, getSent } = await callWith(
    t,

    {
      ...claude,
      AI_MODEL: "claude-opus-5-6",
      AI_WORKSPACE_ID: "wrkspc_test",
    },

    {
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: '{"choice": 1}' },
      ],
    }
  );

  assert.deepEqual(await run(), { choice: 1 });

  assert.equal("thinking" in getSent().body, false);

  assert.equal(
    getSent().headers["anthropic-workspace-id"],
    "wrkspc_test"
  );
});

test("Gemini requests use the native API", async (t) => {
  const { run, getSent } = await callWith(
    t,

    {
      AI_BASE_URL:
        "https://generativelanguage.googleapis.com/v1beta/",
      AI_MODEL: "gemini-3.5-flash-lite",
    },

    {
      candidates: [
        {
          content: {
            parts: [
              { text: "{ignored}", thought: true },
              { text: '{"allow": true}' },
            ],
          },
        },
      ],
    }
  );

  assert.deepEqual(await run(), { allow: true });

  const { url, headers, body } = getSent();

  assert.equal(
    url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
  );

  // New Gemini keys are rejected as Bearer tokens
  assert.equal(headers["x-goog-api-key"], "test-key");

  assert.equal("Authorization" in headers, false);

  assert.equal(
    body.systemInstruction.parts[0].text,
    "Return JSON"
  );

  assert.equal(body.contents[0].parts[0].text, "Hello");
});

test("A blocked Gemini reply is an error, not an approval", async (t) => {
  const { run } = await callWith(
    t,

    {
      AI_BASE_URL:
        "https://generativelanguage.googleapis.com/v1beta",
      AI_MODEL: "gemini-3.5-flash-lite",
    },

    { promptFeedback: { blockReason: "SAFETY" } }
  );

  await assert.rejects(run, /blocked the text/);

  // Chat must reject the message with 422, not 503
  const { decision } = await moderateChat("Some text");

  assert.equal(decision, "block");
});

test("OpenAI-compatible providers still work", async (t) => {
  const { run, getSent } = await callWith(
    t,

    {
      AI_BASE_URL: "https://api.groq.com/openai/v1",
      AI_MODEL: "openai/gpt-oss-20b",
    },

    { choices: [{ message: { content: '{"allow": false}' } }] }
  );

  assert.deepEqual(await run(), { allow: false });

  assert.equal(
    getSent().url,
    "https://api.groq.com/openai/v1/chat/completions"
  );

  assert.equal(getSent().body.reasoning_effort, "low");
});

test("Provider errors explain the reason", async (t) => {
  const { run } = await callWith(
    t,
    claude,
    { error: { message: "Credit balance is too low" } },
    400
  );

  await assert.rejects(run, /HTTP 400: Credit balance/);
});

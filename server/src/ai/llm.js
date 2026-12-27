export const completeJSON = async ({
  system,
  user,
  maxTokens = 120,
}) => {
  const apiKey =
    process.env.AI_API_KEY;

  const model =
    process.env.AI_MODEL;

  const baseUrl = (
    process.env.AI_BASE_URL ||
    "https://api.groq.com/openai/v1"
  ).replace(/\/$/, "");

  if (!apiKey || !model) {
    throw new Error(
      "AI provider is not configured"
    );
  }

  const configuredTimeout = Number(
    process.env.AI_TIMEOUT_MS || 4000
  );

  const timeout =
    Number.isFinite(configuredTimeout) &&
    configuredTimeout >= 500 &&
    configuredTimeout <= 8000

      ? configuredTimeout

      : 4000;

  // GPT-OSS models think before answering, and that
  // thinking uses output tokens too.
  const isReasoningModel =
    /gpt-oss/i.test(model);

  const response = await fetch(
    `${baseUrl}/chat/completions`,

    {
      method: "POST",

      headers: {
        Authorization: `Bearer ${apiKey}`,

        "Content-Type": "application/json",
      },

      signal: AbortSignal.timeout(
        timeout
      ),

      body: JSON.stringify({
        model,

        messages: [
          {
            role: "system",

            content: system,
          },

          {
            role: "user",

            content: user,
          },
        ],

        temperature: 0.1,

        max_completion_tokens:
          isReasoningModel
            ? maxTokens + 500
            : maxTokens,

        ...(isReasoningModel
          ? {
              reasoning_effort: "low",

              include_reasoning: false,
            }
          : {}),

        response_format: {
          type: "json_object",
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `AI provider returned HTTP ${response.status}`
    );
  }

  const data = await response.json();

  const content =
    data.choices?.[0]?.message?.content;

  if (typeof content !== "string") {
    throw new Error(
      "Missing AI response content"
    );
  }

  return JSON.parse(content);
};

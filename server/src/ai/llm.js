// Works with the Gemini API, the Claude API and any
// OpenAI-compatible API, such as Groq. The provider is
// chosen from the address in AI_BASE_URL.
const DEFAULT_BASE_URL =
  "https://api.anthropic.com/v1";

const buildGeminiRequest = ({
  baseUrl,
  apiKey,
  model,
  system,
  user,
  maxTokens,
}) => ({
  url: `${baseUrl}/models/${model}:generateContent`,

  headers: {
    "x-goog-api-key": apiKey,
  },

  body: {
    systemInstruction: {
      parts: [
        {
          text: system,
        },
      ],
    },

    contents: [
      {
        role: "user",

        parts: [
          {
            text: user,
          },
        ],
      },
    ],

    generationConfig: {
      // Thinking also counts towards this limit.
      maxOutputTokens: maxTokens + 1000,
    },
  },
});

const readGeminiContent = (data) =>
  data.candidates?.[0]?.content?.parts
    ?.filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("");

const buildClaudeRequest = ({
  baseUrl,
  apiKey,
  model,
  system,
  user,
  maxTokens,
}) => ({
  url: `${baseUrl}/messages`,

  headers: {
    Authorization: `Bearer ${apiKey}`,

    "anthropic-version": "2026-10-21",

    // Only needed for keys that are not
    // limited to one workspace.
    ...(process.env.AI_WORKSPACE_ID
      ? {
          "anthropic-workspace-id":
            process.env.AI_WORKSPACE_ID,
        }
      : {}),
  },

  body: {
    model,

    // Thinking also counts towards this limit.
    max_tokens: maxTokens + 1000,

    system,

    messages: [
      {
        role: "user",

        content: user,
      },
    ],

    output_config: {
      effort: "low",
    },

    // Haiku can answer without thinking, which is faster.
    ...(/haiku/i.test(model)
      ? {
          thinking: {
            type: "disabled",
          },
        }
      : {}),
  },
});

const buildOpenAIRequest = ({
  baseUrl,
  apiKey,
  model,
  system,
  user,
  maxTokens,
}) => {
  // GPT-OSS models think before answering, and that
  // thinking uses output tokens too.
  const isReasoningModel =
    /gpt-oss/i.test(model);

  return {
    url: `${baseUrl}/chat/completions`,

    headers: {
      Authorization: `Bearer ${apiKey}`,
    },

    body: {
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
    },
  };
};

const readClaudeContent = (data) =>
  data.content?.findLast(
    (block) => block.type === "text"
  )?.text;

const readOpenAIContent = (data) =>
  data.choices?.[0]?.message?.content;

const getProvider = (baseUrl) => {
  const { hostname } = new URL(baseUrl);

  if (
    hostname === "generativelanguage.googleapis.com"
  ) {
    return {
      buildRequest: buildGeminiRequest,

      readContent: readGeminiContent,
    };
  }

  if (hostname === "api.anthropic.com") {
    return {
      buildRequest: buildClaudeRequest,

      readContent: readClaudeContent,
    };
  }

  return {
    buildRequest: buildOpenAIRequest,

    readContent: readOpenAIContent,
  };
};

// Accepts plain JSON, or JSON inside other text.
const parseJSON = (content) => {
  const start = content.indexOf("{");

  const end = content.lastIndexOf("}");

  if (start === -1 || end < start) {
    throw new Error(
      "AI response is not JSON"
    );
  }

  return JSON.parse(
    content.slice(start, end + 1)
  );
};

const readErrorMessage = async (response) => {
  try {
    const data = await response.json();

    return String(
      data.error?.message || ""
    ).slice(0, 300);
  } catch {
    return "";
  }
};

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
    DEFAULT_BASE_URL
  ).replace(/\/+$/, "");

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

  const { buildRequest, readContent } =
    getProvider(baseUrl);

  const { url, headers, body } = buildRequest({
    baseUrl,
    apiKey,
    model,
    system,
    user,
    maxTokens,
  });

  const response = await fetch(url, {
    method: "POST",

    headers: {
      ...headers,

      "Content-Type": "application/json",
    },

    signal: AbortSignal.timeout(timeout),

    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const reason =
      await readErrorMessage(response);

    throw new Error(
      `AI provider returned HTTP ${response.status}` +
        (reason ? `: ${reason}` : "")
    );
  }

  const data = await response.json();

  // Gemini refuses to process some abusive text
  if (
    data.promptFeedback?.blockReason ||
    data.candidates?.[0]?.finishReason === "SAFETY"
  ) {
    const error = new Error(
      "AI provider blocked the text"
    );

    error.blocked = true;

    throw error;
  }

  const content = readContent(data);

  if (typeof content !== "string" || !content) {
    throw new Error(
      "Missing AI response content"
    );
  }

  return parseJSON(content);
};

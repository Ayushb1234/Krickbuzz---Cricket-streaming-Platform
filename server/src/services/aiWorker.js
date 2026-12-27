import Ball from "../models/Ball.js";
import matchEvents from "./matchEvents.js";

import {
  generateBallCommentary,
  generateInningsHighlights,
} from "../ai/grounded.js";

import {
  getMatchFacts,
  buildInningsFacts,
} from "./matchFacts.js";

import {
  completeJSON,
} from "../ai/llm.js";

import {
  createAIBudget,
} from "../ai/budget.js";

const COMMENTARY_BATCH_SIZE = 4;

// Older balls get commentary too, but they do not use
// the AI quota and are not broadcast to live fans.
const RECENT_MS = 60000;

const configuredLimit = Number(
  process.env.AI_BACKGROUND_DAILY_LIMIT ?? 40
);

const budget = createAIBudget({
  dailyLimit:
    Number.isFinite(configuredLimit) &&
    configuredLimit >= 0
      ? configuredLimit
      : 40,
});

const useAIForEveryBall =
  process.env.AI_COMMENTARY_BALLS === "all";

const isRecent = (ball) =>
  Date.now() - new Date(ball.createdAt).getTime() <
  RECENT_MS;

const isKeyMoment = (ball) =>
  ball.wicket || ball.batterRuns === 6;

// Used when the budget does not allow an AI call.
// The generators then return their grounded fallback.
const skipAI = async () => {
  throw new Error("AI call skipped");
};

const callAI = async (request) => {
  try {
    return await completeJSON(request);
  } catch (error) {
    budget.reportFailure();

    console.error(
      "[AI] Provider unavailable, using fallback:",
      error.message
    );

    throw error;
  }
};

let commentaryTimer = null;
let summaryTimer = null;

let commentaryJob = null;
let summaryJob = null;

async function processBall(ball) {
  const recent = isRecent(ball);

  const allowAI =
    recent &&
    (useAIForEveryBall || isKeyMoment(ball)) &&
    budget.take(1);

  const generated =
    await generateBallCommentary(
      ball,
      allowAI ? callAI : skipAI
    );

  const generatedAt = new Date();

  const result = await Ball.updateOne(
    {
      _id: ball._id,

      // Do not overwrite existing commentary.
      commentary: null,
    },

    {
      $set: {
        commentary: generated.commentary,

        commentarySource: generated.source,

        commentaryGeneratedAt: generatedAt,
      },
    }
  );

  if (result.modifiedCount !== 1 || !recent) {
    return;
  }

  matchEvents.emit("match:update", {
    type: "commentary",
    matchId: ball.matchId,
    seq: ball.seq,
    commentary: generated.commentary,
    commentarySource: generated.source,
    generatedAt: generatedAt.toISOString(),
  });
}

async function processPendingCommentary() {
  const pending = await Ball.find({
    commentary: null,
  })
    .sort({ createdAt: -1 })
    .limit(COMMENTARY_BATCH_SIZE)
    .lean();

  if (pending.length === 0) {
    return;
  }

  const results = await Promise.allSettled(
    pending.map(processBall)
  );

  for (const result of results) {
    if (result.status === "rejected") {
      console.error(
        "[AI] Commentary processing failed:",
        result.reason?.message
      );
    }
  }
}

export function serializeInningsSummary(ball) {
  return {
    matchId: ball.matchId,
    cycle: ball.cycle,
    innings: ball.innings,
    seq: ball.seq,
    battingTeam: ball.battingTeam,

    highlights: ball.inningsSummary.highlights,

    source: ball.inningsSummary.source,

    generatedAt: ball.inningsSummary.generatedAt,
  };
}

async function processPendingSummary() {
  const ball = await Ball.findOne({
    inningsComplete: true,
    inningsSummary: null,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!ball) {
    return;
  }

  const facts = await getMatchFacts({
    matchId: ball.matchId,
    cycle: ball.cycle,
    innings: ball.innings,

    seq: {
      $lte: ball.seq,
    },
  });

  const candidates = buildInningsFacts(
    ball,
    facts
  );

  const recent = isRecent(ball);

  const generated =
    await generateInningsHighlights(
      candidates,
      recent && budget.take() ? callAI : skipAI
    );

  const summary = {
    highlights: generated.highlights,
    source: generated.source,
    generatedAt: new Date(),
  };

  const result = await Ball.updateOne(
    {
      _id: ball._id,
      inningsSummary: null,
    },

    {
      $set: {
        inningsSummary: summary,
      },
    }
  );

  if (result.modifiedCount !== 1 || !recent) {
    return;
  }

  matchEvents.emit("match:update", {
    type: "innings-summary",

    ...serializeInningsSummary({
      ...ball,
      inningsSummary: summary,
    }),
  });
}

function tickCommentary() {
  if (commentaryJob) {
    return;
  }

  commentaryJob = Promise.resolve()
    .then(processPendingCommentary)
    .catch((error) => {
      console.error(
        "[AI] Worker error:",
        error.message
      );
    })
    .finally(() => {
      commentaryJob = null;
    });
}

function tickSummary() {
  if (summaryJob) {
    return;
  }

  summaryJob = Promise.resolve()
    .then(processPendingSummary)
    .catch((error) => {
      console.error(
        "[AI] Summary error:",
        error.message
      );
    })
    .finally(() => {
      summaryJob = null;
    });
}

export function startAIWorker() {
  if (commentaryTimer || summaryTimer) {
    return;
  }

  commentaryTimer = setInterval(
    tickCommentary,
    500
  );

  summaryTimer = setInterval(
    tickSummary,
    2000
  );

  tickCommentary();
  tickSummary();

  console.log(
    "[AI] Background intelligence worker started"
  );
}

export async function stopAIWorker() {
  clearInterval(commentaryTimer);
  clearInterval(summaryTimer);

  commentaryTimer = null;
  summaryTimer = null;

  await Promise.allSettled(
    [commentaryJob, summaryJob].filter(Boolean)
  );

  console.log(
    "[AI] Background intelligence worker stopped"
  );
}

import mongoose from "mongoose";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import {
  createDelivery,
} from "./scoring.js";

import matchEvents from "./matchEvents.js";

import {
  settlePredictionsForBall,
} from "./predictions.js";

import {
  publishLeaderboard,
} from "./leaderboard.js";

let running = false;
let timer = null;

// Serialize simulator operations in this process
let queue = Promise.resolve();

const persistBall = async (
  matchId,
  requestedOutcome
) => {
  const session = await mongoose.startSession();

  let committedBall;

  try {
    await session.withTransaction(
      async () => {
        const match = await Match.findOne({
          matchId,
        })
          .session(session)
          .lean();

        if (!match) {
          const error = new Error(
            "Match not found"
          );

          error.status = 404;

          throw error;
        }

        const {
          ballData,
          nextState,
        } = createDelivery(
          match,
          requestedOutcome
        );

        // Update only the expected match version
        const result = await Match.updateOne(
          {
            matchId,
            lastSeq: match.lastSeq,
          },
          {
            $set: nextState,
          },
          {
            session,
            runValidators: true,
          }
        );

        if (result.matchedCount !== 1) {
          const error = new Error(
            "Concurrent match update detected"
          );

          error.status = 409;

          throw error;
        }

        // Persist the delivery in the same transaction
        const [ball] = await Ball.create(
          [ballData],

          {
            session,
          }
        );

        // Settle predictions within the same transaction
        await settlePredictionsForBall(
          ballData,
          session
        );

        committedBall = ball.toObject();
      },
      {
        readConcern: {
          level: "snapshot",
        },

        writeConcern: {
          w: "majority",
        },
      }
    );
  } finally {
    await session.endSession();
  }

  // Do not publish until the transaction commits
  const event = {
    ...committedBall,
    type: "ball",

    // Time when the committed delivery
    // is handed to the WebSocket hub.
    broadcastAt: Date.now(),
  };

  try {
    matchEvents.emit("ball", event);
  } catch (error) {
    console.error(
      "Ball event listener failed:",
      error.message
    );
  }

  if (event.overClosed) {
    void publishLeaderboard(
      event.matchId,

      event.seq
    ).catch((error) => {
      console.error(
        "Leaderboard broadcast failed:",

        error.message
      );
    });
  }

  return event;
};

export const simulateOneBall = (
  matchId = "demo",

  requestedOutcome
) => {
  const operation = queue.then(
    () =>
      persistBall(
        matchId,

        requestedOutcome
      )
  );

  queue = operation.catch(() => {});

  return operation;
};

export const startSimulator = () => {
  if (running) {
    return;
  }

  running = true;

  const configuredInterval = Number(
    process.env.SIMULATOR_INTERVAL_MS || 2000
  );

  const interval =
    Number.isFinite(configuredInterval) &&
    configuredInterval >= 500 &&
    configuredInterval <= 2500
      ? configuredInterval
      : 2000;

  const tick = async () => {
    if (!running) {
      return;
    }

    const startedAt = Date.now();

    try {
      const ball = await simulateOneBall("demo");

      console.log(
        `[BALL #${ball.seq}] ` +
        `${ball.battingTeam} ` +
        `${ball.scoreAfter.runs}/` +
        `${ball.scoreAfter.wickets} ` +
        `(${ball.scoreAfter.overs}) ` +
        `- ${ball.outcome.toUpperCase()}`
      );
    } catch (error) {
      console.error(
        "Simulator error:",
        error.message
      );
    } finally {
      if (running) {
        const elapsed = Date.now() - startedAt;

        timer = setTimeout(
          tick,
          Math.max(0, interval - elapsed)
        );
      }
    }
  };

  console.log(
    `Demo simulator started: ${interval}ms interval`
  );

  void tick();
};

export const stopSimulator = async () => {
  running = false;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  // Wait for already queued database operations
  await queue;

  console.log("Simulator stopped");
};

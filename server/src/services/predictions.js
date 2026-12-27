import mongoose from "mongoose";

import Match from "../models/Match.js";

import Prediction from "../models/Prediction.js";

import {
  BUCKETS,
  getPredictionWindow,
  getRunsBucket,
  scorePrediction,
} from "./predictionRules.js";

const httpError = (
  status,
  message
) => {
  const error = new Error(message);

  error.status = status;

  return error;
};

export const submitPrediction = async ({
  matchId,
  userId,
  innings,
  over,
  bucket,
  cycle,
}) => {
  if (
    !Number.isInteger(innings) ||
    innings < 1 ||
    innings > 2
  ) {
    throw httpError(
      400,
      "Invalid innings"
    );
  }

  if (
    !Number.isInteger(over) ||
    over < 1
  ) {
    throw httpError(
      400,
      "Invalid over"
    );
  }

  if (!BUCKETS.includes(bucket)) {
    throw httpError(
      400,
      "Bucket must be 0-5, 6-10 or 11+"
    );
  }

  if (
    cycle !== undefined &&
    (
      !Number.isInteger(cycle) ||
      cycle < 1
    )
  ) {
    throw httpError(
      400,
      "Invalid match cycle"
    );
  }

  const session =
    await mongoose.startSession();

  let savedPrediction;

  try {
    await session.withTransaction(
      async () => {
        const match =
          await Match.findOne({
            matchId,
          })
            .session(session)
            .lean();

        if (!match) {
          throw httpError(
            404,
            "Match not found"
          );
        }

        const window =
          getPredictionWindow(match);

        if (
          !window.open ||
          window.innings !== innings ||
          window.over !== over ||
          (
            cycle !== undefined &&
            cycle !== window.cycle
          )
        ) {
          throw httpError(
            409,

            "Prediction window is locked or no longer valid"
          );
        }

        // Shared write coordinates this transaction
        // with the simulator transaction.
        const lockResult =
          await Match.updateOne(
            {
              matchId,

              lastSeq: match.lastSeq,
            },

            {
              $inc: {
                predictionVersion: 1,
              },
            },

            {
              session,
            }
          );

        if (
          lockResult.matchedCount !== 1
        ) {
          throw httpError(
            409,
            "Match changed. Try again."
          );
        }

        const [prediction] =
          await Prediction.create(
            [
              {
                matchId,
                userId,

                cycle: window.cycle,

                innings,
                over,
                bucket,

                status: "pending",
                points: 0,
              },
            ],

            {
              session,
            }
          );

        savedPrediction =
          prediction.toObject();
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

    return savedPrediction;
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(
        409,

        "You already predicted this over"
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

export const settlePredictionsForBall =
  async (ball, session) => {
    if (!ball.overClosed) {
      return;
    }

    const actualRuns =
      ball.overRuns;

    const actualBucket =
      getRunsBucket(actualRuns);

    const scoringBranches = BUCKETS.map(
      (bucket) => ({
        case: {
          $eq: ["$bucket", bucket],
        },

        then: scorePrediction(
          bucket,
          actualBucket
        ),
      })
    );

    const now = new Date();

    // One database operation settles the current
    // over's pending predictions.
    await Prediction.collection.updateMany(
      {
        matchId: ball.matchId,

        cycle: ball.cycle,

        innings: ball.innings,

        over: ball.over,

        status: "pending",
      },

      [
        {
          $set: {
            status: "scored",

            actualRuns,

            actualBucket,

            points: {
              $switch: {
                branches: scoringBranches,

                default: 0,
              },
            },

            settledSeq: ball.seq,

            settledAt: now,

            updatedAt: now,
          },
        },
      ],

      {
        session,
      }
    );

    // If an innings ends early, cancel predictions
    // for overs which will never be played.
    if (ball.inningsComplete) {
      await Prediction.updateMany(
        {
          matchId: ball.matchId,

          cycle: ball.cycle,

          innings: ball.innings,

          over: {
            $gt: ball.over,
          },

          status: "pending",
        },

        {
          $set: {
            status: "cancelled",

            points: 0,

            settledSeq: ball.seq,

            settledAt: now,
          },
        },

        {
          session,
        }
      );
    }
  };

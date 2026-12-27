import "dotenv/config";

import test from "node:test";

import assert from "node:assert/strict";

import { randomUUID } from "node:crypto";

import mongoose from "mongoose";

import Match from "../src/models/Match.js";

import Ball from "../src/models/Ball.js";

import User from "../src/models/User.js";

import Prediction from "../src/models/Prediction.js";

import {
  connectDB,
} from "../src/config/db.js";

import {
  submitPrediction,
  settlePredictionsForBall,
} from "../src/services/predictions.js";

import {
  simulateOneBall,
} from "../src/services/simulator.js";

import {
  getLeaderboard,
} from "../src/services/leaderboard.js";

test(
  "Atomic prediction locking and settlement",

  {
    timeout: 90000,
  },

  async () => {
    const fixtureId =
      `test-predictions-${randomUUID()}`;

    const users = [];

    try {
      await connectDB();

      await Match.init();

      await Ball.init();

      await User.init();

      await Prediction.init();

      await Match.create({
        matchId: fixtureId,

        title: "Test Match",

        teamA: "India",

        teamB: "Australia",

        battingTeam: "India",

        bowlingTeam: "Australia",

        format: "T20",

        status: "live",

        maxOvers: 2,
      });

      // Isolated test users
      for (let i = 0; i < 4; i++) {
        const user = await User.create({
          name: `Test Fan ${i + 1}`,

          email:
            `test-${randomUUID()}@example.com`,

          // These fixtures are not used for login
          passwordHash: "test-fixture-only",

          role: "fan",
        });

        users.push(user);
      }

      const predict = (
        user,
        bucket,
        over = 1
      ) => {
        return submitPrediction({
          matchId: fixtureId,

          userId: user._id,

          cycle: 1,

          innings: 1,

          over,

          bucket,
        });
      };

      // Two simultaneous predictions by the same fan
      const duplicates =
        await Promise.allSettled([
          predict(users[0], "0-5"),

          predict(users[0], "0-5"),
        ]);

      assert.equal(
        duplicates.filter(
          (result) =>
            result.status === "fulfilled"
        ).length,

        1
      );

      assert.equal(
        duplicates.filter(
          (result) =>
            result.status === "rejected"
        ).length,

        1
      );

      const rejected =
        duplicates.find(
          (result) =>
            result.status === "rejected"
        );

      assert.equal(
        rejected.reason.status,

        409
      );

      // Other fans are allowed to predict
      await predict(
        users[1],

        "6-10"
      );

      await predict(
        users[2],

        "11+"
      );

      // First delivery is a wide
      await simulateOneBall(
        fixtureId,

        "wide"
      );

      // The over is already started,
      // despite zero legal deliveries
      await assert.rejects(
        () =>
          predict(
            users[3],

            "0-5",

            1
          ),

        {
          status: 409,
        }
      );

      // Predicting next over remains valid
      await predict(
        users[3],

        "6-10",

        2
      );

      // First over total = wide + four = 5
      await simulateOneBall(
        fixtureId,

        "four"
      );

      let closingBall;

      for (let i = 0; i < 5; i++) {
        closingBall =
          await simulateOneBall(
            fixtureId,

            "dot"
          );
      }

      assert.equal(
        closingBall.overComplete,

        true
      );

      assert.equal(
        closingBall.overRuns,

        5
      );

      const settled =
        await Prediction.find({
          matchId: fixtureId,

          over: 1,

          status: "scored",
        }).lean();

      assert.equal(
        settled.length,

        3
      );

      const expected = {
        "0-5": 10,

        "6-10": 3,

        "11+": 0,
      };

      for (const prediction of settled) {
        assert.equal(
          prediction.points,

          expected[prediction.bucket]
        );

        assert.equal(
          prediction.actualRuns,

          5
        );

        assert.equal(
          prediction.actualBucket,

          "0-5"
        );
      }

      // Verify leaderboard
      const firstLeaderboard =
        await getLeaderboard(
          fixtureId
        );

      assert.equal(
        firstLeaderboard.length,

        3
      );

      assert.deepEqual(
        firstLeaderboard.map(
          (fan) =>
            fan.totalPoints
        ),

        [10, 3, 0]
      );

      // Repeat settlement and check idempotency
      const session =
        await mongoose.startSession();

      try {
        await session.withTransaction(
          async () => {
            await settlePredictionsForBall(
              closingBall,

              session
            );
          }
        );
      } finally {
        await session.endSession();
      }

      const secondLeaderboard =
        await getLeaderboard(
          fixtureId
        );

      assert.deepEqual(
        firstLeaderboard,

        secondLeaderboard
      );

      // Race a prediction against the first ball
      // of the second over.
      const race =
        await Promise.allSettled([
          predict(
            users[1],

            "0-5",

            2
          ),

          simulateOneBall(
            fixtureId,

            "dot"
          ),
        ]);

      assert.equal(
        race[1].status,

        "fulfilled"
      );

      if (race[0].status === "rejected") {
        assert.equal(
          race[0].reason.status,

          409
        );
      }

      // Once the second over has started,
      // further submissions must be rejected.
      await assert.rejects(
        () =>
          predict(
            users[2],

            "11+",

            2
          ),

        {
          status: 409,
        }
      );

      console.log(
        "Concurrent duplicate prevention passed"
      );

      console.log(
        "Wide-delivery locking passed"
      );

      console.log(
        "10/3/0 scoring passed"
      );

      console.log(
        "Persistent leaderboard passed"
      );

      console.log(
        "Idempotent settlement passed"
      );

      console.log(
        "Ball-versus-prediction race passed"
      );
    } finally {
      if (
        mongoose.connection.readyState === 1
      ) {
        await Prediction.deleteMany({
          matchId: fixtureId,
        });

        await Ball.deleteMany({
          matchId: fixtureId,
        });

        await Match.deleteMany({
          matchId: fixtureId,
        });

        await User.deleteMany({
          _id: {
            $in: users.map(
              (user) => user._id
            ),
          },
        });
      }

      await mongoose.disconnect();
    }
  }
);

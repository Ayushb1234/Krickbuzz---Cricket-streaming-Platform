import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { Router } from "express";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import {
  authenticate,
  authorize,
} from "../middleware/auth.js";

import {
  formatOvers,
  calculateRunRate,
} from "../services/scoring.js";

import {
  simulateOneBall,
} from "../services/simulator.js";

import predictionRoutes from "./prediction.routes.js";

import chatRoutes from "./chat.routes.js";

import matchAIRoutes from "./matchAI.routes.js";

import {
  getLeaderboard,
} from "../services/leaderboard.js";

const router = Router();

const formatMatch = (match) => {
  const data = match.toObject();

  return {
    ...data,

    id: data.matchId,

    overs: formatOvers(
      data.legalBalls
    ),

    runRate: calculateRunRate(
      data.runs,
      data.legalBalls
    ),
  };
};

// GET /api/matches
router.get("/", async (req, res, next) => {
  try {
    const matches = await Match.find().sort({
      createdAt: -1,
    });

    return res.status(200).json({
      matches: matches.map(formatMatch),
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/matches/:id/balls?since=100
router.get(
  "/:id/balls",
  async (req, res, next) => {
    try {
      const rawSince = req.query.since ?? "0";

      if (
        typeof rawSince !== "string" ||
        !/^\d+$/.test(rawSince)
      ) {
        return res.status(400).json({
          error: "since must be a non-negative integer",
        });
      }

      const since = Number(rawSince);

      if (!Number.isSafeInteger(since)) {
        return res.status(400).json({
          error: "Invalid sequence number",
        });
      }

      const matchExists = await Match.exists({
        matchId: req.params.id,
      });

      if (!matchExists) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      // Send balls as they are read, so a long history
      // does not have to fit in memory.
      const cursor = Ball.find({
        matchId: req.params.id,

        seq: {
          $gt: since,
        },
      })
        .sort({
          seq: 1,
        })
        .lean()
        .cursor({
          batchSize: 250,
        });

      const readJSON = async function* () {
        let separator = "";

        yield '{"balls":[';

        for await (const ball of cursor) {
          yield separator + JSON.stringify(ball);

          separator = ",";
        }

        yield "]}";
      };

      res.status(200).type("json");

      await pipeline(
        Readable.from(readJSON()),
        res
      );
    } catch (error) {
      // The visitor closed the connection early
      if (
        error.code === "ERR_STREAM_PREMATURE_CLOSE"
      ) {
        return;
      }

      next(error);
    }
  }
);

// GET /api/matches/:id
router.get("/:id", async (req, res, next) => {
  try {
    const match = await Match.findOne({
      matchId: req.params.id,
    });

    if (!match) {
      return res.status(404).json({
        error: "Match not found",
      });
    }

    return res.status(200).json({
      match: formatMatch(match),
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/matches/:id/simulate
router.post(
  "/:id/simulate",
  authenticate,
  authorize("admin"),
  async (req, res, next) => {
    try {
      const ball = await simulateOneBall(
        req.params.id
      );

      return res.status(200).json({
        ball,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/matches/:id/leaderboard
router.get(
  "/:id/leaderboard",

  async (req, res, next) => {
    try {
      const matchExists =
        await Match.exists({
          matchId: req.params.id,
        });

      if (!matchExists) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      const leaderboard =
        await getLeaderboard(
          req.params.id
        );

      return res.status(200).json({
        leaderboard,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Prediction routes
router.use(
  "/:id/predictions",

  predictionRoutes
);

// Chat routes
router.use(
  "/:id/chat",

  chatRoutes
);

// AI routes
router.use("/:id", matchAIRoutes);

export default router;

import { Router } from "express";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import {
  askMatch,
} from "../services/ask.service.js";

import {
  serializeInningsSummary,
} from "../services/aiWorker.js";

const router = Router({
  mergeParams: true,
});

const WINDOW_MS = 30_000;
const MAX_REQUESTS = 10;

const requests = new Map();

function askRateLimit(req, res, next) {
  const now = Date.now();

  for (const [key, value] of requests) {
    if (now >= value.expiresAt) {
      requests.delete(key);
    }
  }

  const key =
    req.ip ||
    req.socket.remoteAddress ||
    "unknown";

  let state = requests.get(key);

  if (!state) {
    if (requests.size >= 10_000) {
      return res.status(429).json({
        error: "AI service is busy. Try again shortly.",
      });
    }

    state = {
      count: 0,
      expiresAt: now + WINDOW_MS,
    };

    requests.set(key, state);
  }

  if (state.count >= MAX_REQUESTS) {
    res.set(
      "Retry-After",
      String(
        Math.ceil(
          (state.expiresAt - now) / 1000
        )
      )
    );

    return res.status(429).json({
      error: "Too many AI questions. Try again shortly.",
    });
  }

  state.count += 1;

  next();
}

router.post(
  "/ask",
  askRateLimit,

  async (req, res, next) => {
    try {
      const { question } = req.body ?? {};

      if (
        typeof question !== "string" ||
        question.trim().length === 0 ||
        question.trim().length > 240
      ) {
        return res.status(400).json({
          error:
            "Question must contain between 1 and 240 characters.",
        });
      }

      const result = await askMatch(
        req.params.id,
        question.trim()
      );

      return res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  "/summaries",

  async (req, res, next) => {
    try {
      const matchExists = await Match.exists({
        matchId: req.params.id,
      });

      if (!matchExists) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      const completed = await Ball.find({
        matchId: req.params.id,
        inningsComplete: true,

        inningsSummary: {
          $ne: null,
        },
      })
        .sort({ seq: -1 })
        .limit(10)
        .lean();

      return res.json({
        summaries: completed.map(
          serializeInningsSummary
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

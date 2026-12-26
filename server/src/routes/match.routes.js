import { Router } from "express";
import Match from "../models/Match.js";

const router = Router();

const formatMatch = (match) => {
  const data = match.toObject();

  const overs =
    `${Math.floor(data.legalBalls / 6)}.${data.legalBalls % 6}`;

  const runRate =
    data.legalBalls === 0
      ? 0
      : Number(
          ((data.runs * 6) / data.legalBalls).toFixed(2)
        );

  return {
    ...data,
    id: data.matchId,
    overs,
    runRate,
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

export default router;
import { Router } from "express";

import Match from "../models/Match.js";

import Prediction from "../models/Prediction.js";

import {
  authenticate,
  authorize,
} from "../middleware/auth.js";

import {
  submitPrediction,
} from "../services/predictions.js";

import {
  getPredictionWindow,
} from "../services/predictionRules.js";

const router = Router({
  mergeParams: true,
});

// GET /api/matches/:id/predictions/window
router.get(
  "/window",

  async (req, res, next) => {
    try {
      const match =
        await Match.findOne({
          matchId: req.params.id,
        }).lean();

      if (!match) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      return res.status(200).json({
        window: getPredictionWindow(
          match
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/matches/:id/predictions
router.get(
  "/",

  authenticate,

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

      const predictions =
        await Prediction.find({
          matchId: req.params.id,

          userId: req.user._id,
        })
          .sort({
            createdAt: -1,
          })
          .limit(20)
          .lean();

      return res.status(200).json({
        predictions,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/matches/:id/predictions
router.post(
  "/",

  authenticate,

  authorize("fan"),

  async (req, res, next) => {
    try {
      const {
        innings,
        over,
        bucket,
        cycle,
      } = req.body || {};

      const prediction =
        await submitPrediction({
          matchId: req.params.id,

          userId: req.user._id,

          innings,

          over,

          bucket,

          cycle,
        });

      return res.status(201).json({
        prediction,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

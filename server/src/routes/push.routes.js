import { Router } from "express";

import Match from "../models/Match.js";

import PushSubscription from
  "../models/PushSubscription.js";

import {
  authenticate,
} from "../middleware/auth.js";

import {
  getPushPublicKey,
  validatePushSubscription,
  normalizeEndpoint,
} from "../services/push.service.js";

const router = Router();

router.get("/public-key", (req, res) => {
  const publicKey =
    getPushPublicKey();

  if (!publicKey) {
    return res.status(503).json({
      error:
        "Push notifications are not configured",
    });
  }

  return res.json({
    publicKey,
  });
});

router.post(
  "/subscribe",

  authenticate,

  async (req, res, next) => {
    try {
      const {
        matchId,
        subscription,
      } = req.body ?? {};

      const normalized =
        validatePushSubscription(
          subscription
        );

      if (
        typeof matchId !== "string" ||
        matchId.length > 64 ||
        !normalized
      ) {
        return res.status(400).json({
          error:
            "Invalid push subscription",
        });
      }

      if (!getPushPublicKey()) {
        return res.status(503).json({
          error:
            "Push notifications unavailable",
        });
      }

      const userId =
        req.user._id ??
        req.user.id;

      const exists = await Match.exists({
        matchId,
      });

      if (!exists) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      const existing =
        await PushSubscription.findOne({
          endpoint:
            normalized.endpoint,
        }).lean();

      if (
        existing &&
        String(existing.userId) !==
          String(userId)
      ) {
        return res.status(409).json({
          error:
            "This browser subscription belongs to another account",
        });
      }

      if (!existing) {
        const count =
          await PushSubscription.countDocuments({
            userId,
          });

        if (count >= 10) {
          return res.status(429).json({
            error:
              "Subscription limit reached",
          });
        }
      }

      await PushSubscription.findOneAndUpdate(
        {
          endpoint:
            normalized.endpoint,

          userId,
        },

        {
          $set: {
            matchId,
            keys: normalized.keys,
          },
        },

        {
          upsert: true,

          runValidators: true,

          setDefaultsOnInsert: true,
        }
      );

      return res.json({
        subscribed: true,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          error:
            "Subscription already belongs to another account",
        });
      }

      next(error);
    }
  }
);

router.delete(
  "/subscribe",

  authenticate,

  async (req, res, next) => {
    try {
      const endpoint =
        normalizeEndpoint(
          req.body?.endpoint
        );

      if (!endpoint) {
        return res.status(400).json({
          error: "Invalid endpoint",
        });
      }

      const userId =
        req.user._id ??
        req.user.id;

      await PushSubscription.deleteOne({
        endpoint,
        userId,
      });

      return res.json({
        subscribed: false,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

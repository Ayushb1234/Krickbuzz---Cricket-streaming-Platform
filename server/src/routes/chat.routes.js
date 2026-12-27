import {
  Router,
} from "express";

import Match from "../models/Match.js";

import {
  authenticate,

  authorize,
} from "../middleware/auth.js";

import {
  chatRateLimit,
} from "../middleware/chatRateLimit.js";

import {
  createChatMessage,

  getChatHistory,
} from "../services/chat.js";

const router = Router({
  mergeParams: true,
});

const validateChat = (
  req,

  res,

  next
) => {
  const raw = req.body?.text;

  if (typeof raw !== "string") {
    return res.status(400).json({
      error: "Message text is required",
    });
  }

  const text = raw
    .trim()
    .replace(/\s+/g, " ");

  if (
    text.length < 1 ||
    text.length > 300
  ) {
    return res.status(400).json({
      error:
        "Message must contain 1 to 300 characters",
    });
  }

  if (
    /[\x00-\x1F\x7F]/.test(text)
  ) {
    return res.status(400).json({
      error: "Invalid message characters",
    });
  }

  req.chatText = text;

  next();
};

// GET /api/matches/:id/chat?limit=50
router.get(
  "/",

  async (req, res, next) => {
    try {
      const rawLimit =
        req.query.limit ?? "50";

      if (
        typeof rawLimit !== "string" ||
        !/^\d+$/.test(rawLimit)
      ) {
        return res.status(400).json({
          error: "Invalid chat history limit",
        });
      }

      const limit = Number(rawLimit);

      if (
        limit < 1 ||
        limit > 100
      ) {
        return res.status(400).json({
          error:
            "Limit must be between 1 and 100",
        });
      }

      const matchExists =
        await Match.exists({
          matchId: req.params.id,
        });

      if (!matchExists) {
        return res.status(404).json({
          error: "Match not found",
        });
      }

      const messages =
        await getChatHistory(
          req.params.id,

          limit
        );

      return res.status(200).json({
        messages,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/matches/:id/chat
router.post(
  "/",

  authenticate,

  authorize("fan", "admin"),

  validateChat,

  chatRateLimit,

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

      const message =
        await createChatMessage({
          matchId: req.params.id,

          user: req.user,

          text: req.chatText,
        });

      return res.status(201).json({
        message,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

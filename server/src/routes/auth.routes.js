import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  signup,
  login,
  getMe,
} from "../controllers/auth.controller.js";

import {
  authenticate,
} from "../middleware/auth.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many authentication requests",
  },
});

router.post("/signup", authLimiter, signup);

router.post("/login", authLimiter, login);

router.get("/me", authenticate, getMe);

export default router;
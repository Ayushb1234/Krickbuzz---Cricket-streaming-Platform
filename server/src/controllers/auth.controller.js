import bcrypt from "bcryptjs";

import User from "../models/User.js";

import {
  BCRYPT_ROUNDS,
  runHash,
  normalizeEmail,
  isValidEmail,
  isValidPassword,
  createToken,
  publicUser,
} from "../utils/auth.js";

// POST /api/auth/signup
export const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    const cleanName =
      typeof name === "string" ? name.trim() : "";

    const cleanEmail = normalizeEmail(email);

    if (cleanName.length < 2 || cleanName.length > 60) {
      return res.status(400).json({
        error: "Name must contain 2 to 60 characters",
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        error: "Invalid email address",
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        error:
          "Password must be at least 8 characters and at most 72 UTF-8 bytes",
      });
    }

    const existingUser = await User.findOne({
      email: cleanEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        error: "Email already registered",
      });
    }

    const passwordHash = await runHash(() =>
      bcrypt.hash(password, BCRYPT_ROUNDS)
    );

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role: "fan",
    });

    const token = createToken(user);

    return res.status(201).json({
      token,
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: "Email already registered",
      });
    }

    next(error);
  }
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    const cleanEmail = normalizeEmail(email);

    if (
      !isValidEmail(cleanEmail) ||
      !isValidPassword(password)
    ) {
      return res.status(400).json({
        error: "Invalid email or password",
      });
    }

    const user = await User.findOne({
      email: cleanEmail,
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const passwordMatches = await runHash(() =>
      bcrypt.compare(password, user.passwordHash)
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const token = createToken(user);

    return res.status(200).json({
      token,
      user: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/me
export const getMe = (req, res) => {
  return res.status(200).json({
    user: publicUser(req.user),
  });
};
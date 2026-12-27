import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";

export const authenticate = async (req, res, next) => {
  const authorization = req.get("Authorization");

  if (
    !authorization ||
    !/^Bearer\s+\S+$/i.test(authorization)
  ) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  const token = authorization.split(/\s+/)[1];

  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"],
        issuer: "krikbuzz-live",
        audience: "krikbuzz-client",
      }
    );

    if (
      typeof payload.sub !== "string" ||
      !mongoose.isObjectIdOrHexString(payload.sub)
    ) {
      throw new Error("Invalid token subject");
    }
  } catch {
    return res.status(401).json({
      error: "Invalid or expired token",
    });
  }

  try {
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        error: "User account not found",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    next(error);
  }
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: "Insufficient permissions",
      });
    }

    next();
  };
};
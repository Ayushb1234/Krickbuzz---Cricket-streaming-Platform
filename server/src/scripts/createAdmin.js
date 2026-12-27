import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import User from "../models/User.js";
import { connectDB } from "../config/db.js";

import {
  BCRYPT_ROUNDS,
  normalizeEmail,
  isValidEmail,
  isValidPassword,
} from "../utils/auth.js";

const createAdmin = async () => {
  try {
    const email = normalizeEmail(
      process.env.ADMIN_EMAIL
    );

    const password = process.env.ADMIN_PASSWORD;

    if (
      !isValidEmail(email) ||
      !isValidPassword(password)
    ) {
      throw new Error(
        "Configure valid ADMIN_EMAIL and ADMIN_PASSWORD"
      );
    }

    await connectDB();

    await User.init();

    const existingUser = await User.findOne({
      email,
    });

    if (existingUser) {
      if (existingUser.role !== "admin") {
        throw new Error(
          "Email already belongs to a non-admin account"
        );
      }

      console.log("Admin already exists:", email);

      return;
    }

    const passwordHash = await bcrypt.hash(
      password,
      BCRYPT_ROUNDS
    );

    await User.create({
      name: "Krikbuzz Admin",
      email,
      passwordHash,
      role: "admin",
    });

    console.log("Admin created successfully:", email);
  } catch (error) {
    console.error(
      "Admin creation failed:",
      error.message
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

createAdmin();
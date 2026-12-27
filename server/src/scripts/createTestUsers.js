// Creates the public test logins listed in the README.
// Never reuse these passwords for a real account.
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import User from "../models/User.js";
import { connectDB } from "../config/db.js";
import { BCRYPT_ROUNDS } from "../utils/auth.js";

const TEST_USERS = [
  {
    name: "Judge Fan",
    email: "judge.fan@example.com",
    password: "JudgeFan@2026",
    role: "fan",
  },
  {
    name: "Judge Admin",
    email: "judge.admin@example.com",
    password: "JudgeAdmin@2026",
    role: "admin",
  },
];

try {
  await connectDB();

  await User.init();

  for (const { password, ...user } of TEST_USERS) {
    const passwordHash = await bcrypt.hash(
      password,
      BCRYPT_ROUNDS
    );

    await User.updateOne(
      { email: user.email },

      { $set: { ...user, passwordHash } },

      { upsert: true, runValidators: true }
    );

    console.log(`Ready: ${user.email} (${user.role})`);
  }
} catch (error) {
  console.error(
    "Test user creation failed:",
    error.message
  );

  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

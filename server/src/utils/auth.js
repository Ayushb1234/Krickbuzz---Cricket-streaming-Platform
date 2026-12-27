import jwt from "jsonwebtoken";

export const assertAuthConfig = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error(
      "JWT_SECRET must contain at least 32 bytes"
    );
  }
};

// 10 is the recommended minimum for bcrypt. Each step up
// doubles the work, which is slow on small free servers.
export const BCRYPT_ROUNDS = 10;

// Run one password hash at a time, so many people signing up
// together cannot delay live balls.
let hashQueue = Promise.resolve();

export const runHash = (task) => {
  const result = hashQueue.then(task);

  hashQueue = result.catch(() => {});

  return result;
};

export const normalizeEmail = (email) => {
  return typeof email === "string"
    ? email.trim().toLowerCase()
    : "";
};

export const isValidEmail = (email) => {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
};

export const isValidPassword = (password) => {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
};

export const createToken = (user) => {
  return jwt.sign(
    {},
    process.env.JWT_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      algorithm: "HS256",
      issuer: "krikbuzz-live",
      audience: "krikbuzz-client",
    }
  );
};

export const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
});
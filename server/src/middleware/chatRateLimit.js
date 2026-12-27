import {
  createSlidingWindowLimiter,
} from "../utils/slidingWindow.js";

const limiter =
  createSlidingWindowLimiter({
    limit: 5,

    windowMs: 10000,
  });

const cleanup = setInterval(
  () => limiter.prune(),

  30000
);

cleanup.unref();

export const chatRateLimit = (
  req,
  res,
  next
) => {
  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  const userId =
    req.user._id.toString();

  const result =
    limiter.consume(userId);

  if (!result.allowed) {
    const retryAfterSeconds =
      Math.ceil(
        result.retryAfterMs / 1000
      );

    res.set(
      "Retry-After",

      String(retryAfterSeconds)
    );

    return res.status(429).json({
      error:
        "Too many chat messages. Please wait.",

      retryAfterMs:
        result.retryAfterMs,
    });
  }

  next();
};

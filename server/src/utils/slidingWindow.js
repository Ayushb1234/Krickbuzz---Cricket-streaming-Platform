export const createSlidingWindowLimiter =
  ({
    limit = 5,

    windowMs = 10000,

    clock = Date.now,
  } = {}) => {
    const attempts = new Map();

    const getRecent = (
      key,
      now
    ) => {
      const timestamps =
        attempts.get(key) || [];

      return timestamps.filter(
        (timestamp) =>
          timestamp > now - windowMs
      );
    };

    const consume = (key) => {
      const now = clock();

      const recent =
        getRecent(
          key,
          now
        );

      if (recent.length >= limit) {
        attempts.set(
          key,
          recent
        );

        const retryAfterMs =
          Math.max(
            1,

            recent[0] +
              windowMs -
              now
          );

        return {
          allowed: false,

          remaining: 0,

          retryAfterMs,
        };
      }

      recent.push(now);

      attempts.set(
        key,
        recent
      );

      return {
        allowed: true,

        remaining:
          limit - recent.length,

        retryAfterMs: 0,
      };
    };

    const prune = () => {
      const now = clock();

      for (
        const key of attempts.keys()
      ) {
        const recent =
          getRecent(
            key,
            now
          );

        if (
          recent.length === 0
        ) {
          attempts.delete(key);
        } else {
          attempts.set(
            key,
            recent
          );
        }
      }
    };

    return {
      consume,

      prune,
    };
  };

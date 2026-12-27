// Limits how often background work (commentary and innings
// summaries) may call the AI, so chat moderation and
// Ask the Match always keep part of the provider quota.
const DAY_MS = 24 * 60 * 60 * 1000;

export const createAIBudget = ({
  dailyLimit,

  pauseMs = 60000,

  clock = Date.now,
}) => {
  // Allow a small burst, then refill evenly over the day.
  const capacity = Math.ceil(dailyLimit / 8);

  let tokens = capacity;

  let updatedAt = clock();

  let pausedUntil = 0;

  return {
    // reserve: calls to leave for more important work
    take(reserve = 0) {
      const now = clock();

      tokens = Math.min(
        capacity,

        tokens +
          ((now - updatedAt) * dailyLimit) / DAY_MS
      );

      updatedAt = now;

      if (
        now < pausedUntil ||
        tokens < 1 + reserve
      ) {
        return false;
      }

      tokens -= 1;

      return true;
    },

    // Stop calling a failing provider for a while.
    reportFailure() {
      pausedUntil = clock() + pauseMs;
    },
  };
};

export const BUCKETS = [
  "0-5",
  "6-10",
  "11+",
];

export const getRunsBucket = (runs) => {
  if (
    !Number.isInteger(runs) ||
    runs < 0
  ) {
    throw new Error(
      "Runs must be a non-negative integer"
    );
  }

  if (runs <= 5) {
    return "0-5";
  }

  if (runs <= 10) {
    return "6-10";
  }

  return "11+";
};

export const scorePrediction = (
  predictedBucket,
  actualBucket
) => {
  const predictedIndex =
    BUCKETS.indexOf(predictedBucket);

  const actualIndex =
    BUCKETS.indexOf(actualBucket);

  if (
    predictedIndex === -1 ||
    actualIndex === -1
  ) {
    throw new Error(
      "Invalid prediction bucket"
    );
  }

  const difference = Math.abs(
    predictedIndex - actualIndex
  );

  if (difference === 0) {
    return 10;
  }

  if (difference === 1) {
    return 3;
  }

  return 0;
};

export const getPredictionWindow = (match) => {
  const cycle = match.cycle ?? 1;

  const innings = match.innings;

  if (match.status !== "live") {
    return {
      open: false,
      cycle,
      innings,
      over: null,
    };
  }

  // First innings completed:
  // next delivery starts second innings
  if (
    match.inningsComplete &&
    innings === 1
  ) {
    return {
      open: true,
      cycle,
      innings: 2,
      over: 1,
    };
  }

  // Match completed:
  // next delivery begins another demo cycle
  if (
    match.inningsComplete &&
    innings === 2
  ) {
    return {
      open: true,
      cycle: cycle + 1,
      innings: 1,
      over: 1,
    };
  }

  const legalBalls =
    match.legalBalls;

  const currentOver =
    Math.floor(legalBalls / 6) + 1;

  // A wide/no-ball starts an over even if
  // legalBalls has not increased.
  const overStarted =
    legalBalls % 6 !== 0 ||
    (match.overRuns ?? 0) > 0;

  const targetOver = overStarted
    ? currentOver + 1
    : currentOver;

  if (targetOver > match.maxOvers) {
    return {
      open: false,

      cycle,

      innings,

      over: null,
    };
  }

  return {
    open: true,

    cycle,

    innings,

    over: targetOver,
  };
};

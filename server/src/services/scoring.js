const OUTCOMES = {
  dot: {
    batterRuns: 0,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  single: {
    batterRuns: 1,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  double: {
    batterRuns: 2,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  triple: {
    batterRuns: 3,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  four: {
    batterRuns: 4,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  six: {
    batterRuns: 6,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: false,
  },

  wide: {
    batterRuns: 0,
    extraRuns: 1,
    extraType: "wide",
    isLegal: false,
    wicket: false,
  },

  no_ball: {
    batterRuns: 0,
    extraRuns: 1,
    extraType: "no_ball",
    isLegal: false,
    wicket: false,
  },

  wicket: {
    batterRuns: 0,
    extraRuns: 0,
    extraType: "none",
    isLegal: true,
    wicket: true,
  },
};

const WEIGHTED_OUTCOMES = [
  ["dot", 28],
  ["single", 32],
  ["double", 12],
  ["triple", 2],
  ["four", 12],
  ["six", 6],
  ["wicket", 5],
  ["wide", 2],
  ["no_ball", 1],
];

export const chooseOutcome = () => {
  const random = Math.random() * 100;

  let cumulative = 0;

  for (const [outcome, weight] of WEIGHTED_OUTCOMES) {
    cumulative += weight;

    if (random < cumulative) {
      return outcome;
    }
  }

  return "dot";
};

export const formatOvers = (legalBalls) => {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
};

export const calculateRunRate = (
  runs,
  legalBalls
) => {
  if (legalBalls === 0) {
    return 0;
  }

  return Number(
    ((runs * 6) / legalBalls).toFixed(2)
  );
};

const batterName = (team, index) => {
  return `${team} Batter ${index + 1}`;
};

const bowlerName = (team, over) => {
  const bowlerIndex = (over - 1) % 5;

  return `${team} Bowler ${bowlerIndex + 1}`;
};

const resetInnings = (state) => ({
  ...state,

  runs: 0,
  wickets: 0,
  legalBalls: 0,
  overRuns: 0,

  strikerIndex: 0,
  nonStrikerIndex: 1,
  nextBatterIndex: 2,

  freeHit: false,
  inningsComplete: false,
  matchComplete: false,
});

const prepareInnings = (match) => {
  let state = {
    ...match,

    cycle: match.cycle ?? 1,
    overRuns: match.overRuns ?? 0,

    strikerIndex: match.strikerIndex ?? 0,
    nonStrikerIndex: match.nonStrikerIndex ?? 1,
    nextBatterIndex: match.nextBatterIndex ?? 2,

    freeHit: match.freeHit ?? false,
    inningsComplete: match.inningsComplete ?? false,
    matchComplete: match.matchComplete ?? false,

    firstInningsRuns:
      match.firstInningsRuns ?? null,
  };

  if (!state.inningsComplete) {
    return state;
  }

  // Start the second innings
  if (state.innings === 1) {
    const firstInningsRuns =
      state.firstInningsRuns ?? state.runs;

    state = resetInnings(state);

    return {
      ...state,

      innings: 2,

      battingTeam: state.teamB,
      bowlingTeam: state.teamA,

      firstInningsRuns,
      target: firstInningsRuns + 1,
    };
  }

  // Start another demo match cycle
  state = resetInnings(state);

  return {
    ...state,

    cycle: state.cycle + 1,
    innings: 1,

    battingTeam: state.teamA,
    bowlingTeam: state.teamB,

    firstInningsRuns: null,
    target: null,
  };
};

export const createDelivery = (
  currentMatch,
  requestedOutcome = chooseOutcome()
) => {
  const state = prepareInnings(currentMatch);

  if (!Object.hasOwn(OUTCOMES, requestedOutcome)) {
    throw new Error("Invalid delivery outcome");
  }

  // Simplified free-hit rule:
  // a bowler's wicket cannot occur on a free hit.
  const outcome =
    state.freeHit && requestedOutcome === "wicket"
      ? "dot"
      : requestedOutcome;

  const delivery = OUTCOMES[outcome];

  const seq = state.lastSeq + 1;

  // Over numbers are 1-based for predictions.
  const over =
    Math.floor(state.legalBalls / 6) + 1;

  const ball =
    (state.legalBalls % 6) + 1;

  const totalRuns =
    delivery.batterRuns + delivery.extraRuns;

  const runs = state.runs + totalRuns;

  const wickets =
    state.wickets + Number(delivery.wicket);

  const legalBalls =
    state.legalBalls + Number(delivery.isLegal);

  const overRuns =
    state.overRuns + totalRuns;

  const overComplete =
    delivery.isLegal && legalBalls % 6 === 0;

  const allOut = wickets >= 10;

  const oversFinished =
    legalBalls >= state.maxOvers * 6;

  const chaseCompleted =
    state.innings === 2 &&
    state.target !== null &&
    runs >= state.target;

  const inningsComplete =
    allOut ||
    oversFinished ||
    chaseCompleted;

  const matchComplete =
    inningsComplete && state.innings === 2;

  // Current ball's players, before rotation
  const batter = batterName(
    state.battingTeam,
    state.strikerIndex
  );

  const bowler = bowlerName(
    state.bowlingTeam,
    over
  );

  let strikerIndex = state.strikerIndex;

  let nonStrikerIndex = state.nonStrikerIndex;

  let nextBatterIndex = state.nextBatterIndex;

  if (!inningsComplete) {
    // Wicket: replace the dismissed striker
    if (
      delivery.wicket &&
      nextBatterIndex < 11
    ) {
      strikerIndex = nextBatterIndex;

      nextBatterIndex += 1;
    }

    // Odd runs change the strike
    if (delivery.batterRuns % 2 === 1) {
      [
        strikerIndex,
        nonStrikerIndex,
      ] = [
        nonStrikerIndex,
        strikerIndex,
      ];
    }

    // Strike changes at the end of an over
    if (overComplete) {
      [
        strikerIndex,
        nonStrikerIndex,
      ] = [
        nonStrikerIndex,
        strikerIndex,
      ];
    }
  }

  const freeHit =
    outcome === "no_ball" ||
    (state.freeHit && !delivery.isLegal);

  const firstInningsRuns =
    state.innings === 1 && inningsComplete
      ? runs
      : state.firstInningsRuns;

  const scoreAfter = {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(
      runs,
      legalBalls
    ),
    target: state.target,
  };

  const ballData = {
    matchId: state.matchId,

    seq,
    cycle: state.cycle,
    innings: state.innings,

    over,
    ball,

    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,

    batter,
    bowler,

    ...delivery,

    outcome,
    totalRuns,

    legalBallsBefore: state.legalBalls,
    legalBallsAfter: legalBalls,

    overRuns,
    overComplete,

    overClosed:
      overComplete || inningsComplete,

    inningsComplete,
    matchComplete,

    scoreAfter,

    commentary: null,
  };

  const nextState = {
    cycle: state.cycle,
    innings: state.innings,

    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,

    runs,
    wickets,
    legalBalls,

    lastSeq: seq,

    target: state.target,

    firstInningsRuns,

    overRuns:
      overComplete || inningsComplete
        ? 0
        : overRuns,

    strikerIndex,
    nonStrikerIndex,
    nextBatterIndex,

    freeHit,

    inningsComplete,
    matchComplete,
  };

  return {
    ballData,
    nextState,
  };
};

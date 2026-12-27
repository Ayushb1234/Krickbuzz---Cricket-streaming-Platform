import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { classifyQuestion } from "../ai/askIntent.js";

import {
  commentaryCandidates,
} from "../ai/grounded.js";

import {
  getMatchFacts,
  getLeaders,
  getRunRate,
  formatCricketOvers,
} from "./matchFacts.js";

export const UNKNOWN_ANSWER =
  "I cannot answer that from the stored match data. " +
  "Try asking about the score, top scorer, wickets, " +
  "run rate, boundaries, last ball, last over or target.";

export function renderMatchAnswer({
  intent,
  match,
  facts,
  lastBall,
  lastOver,
}) {
  switch (intent) {
    case "current_score":
      return (
        `${match.battingTeam} are ` +
        `${match.runs}/${match.wickets} after ` +
        `${formatCricketOvers(match.legalBalls)} overs. ` +
        `Current innings: ${match.innings}.`
      );

    case "top_scorer": {
      const leaders = getLeaders(
        facts?.batters ?? [],
        "runs"
      );

      if (!leaders) {
        return "No batter scoring data is available yet.";
      }

      return (
        `Leading scorer(s) in the current match: ` +
        `${leaders.names}, with ${leaders.value} runs.`
      );
    }

    case "top_bowler": {
      const leaders = getLeaders(
        facts?.bowlers ?? [],
        "wickets"
      );

      if (!leaders) {
        return "No bowler wickets have been recorded yet.";
      }

      return (
        `Leading wicket-taker(s) in the current match: ` +
        `${leaders.names}, with ${leaders.value} wickets.`
      );
    }

    case "run_rate":
      if (match.legalBalls === 0) {
        return (
          "The run rate is not available until " +
          "the first legal delivery."
        );
      }

      return (
        `The current run rate of ${match.battingTeam} is ` +
        `${getRunRate(
          match.runs,
          match.legalBalls
        ).toFixed(2)} runs per over.`
      );

    case "boundaries":
      return (
        `In the current innings, ${match.battingTeam} ` +
        `have hit ${facts?.totals?.fours ?? 0} fours ` +
        `and ${facts?.totals?.sixes ?? 0} sixes.`
      );

    case "last_ball":
      if (!lastBall) {
        return "No deliveries have been recorded yet.";
      }

      return (
        `Latest delivery: ` +
        commentaryCandidates(lastBall)[0]
      );

    case "last_over":
      if (!lastOver) {
        return (
          "No over has been completed or closed " +
          "in the current innings yet."
        );
      }

      return (
        `Over ${lastOver.over} ` +
        `(${lastOver.overComplete ? "completed" : "closed at innings end"}) ` +
        `produced ${lastOver.overRuns} runs. ` +
        `The score was ${lastOver.scoreAfter.runs}/` +
        `${lastOver.scoreAfter.wickets}.`
      );

    case "target":
      if (
        match.innings !== 2 ||
        !Number.isInteger(match.target) ||
        match.target < 1
      ) {
        return (
          "The chase target is not available " +
          "until the second innings."
        );
      }

      return (
        `The target is ${match.target} runs. ` +
        `${match.battingTeam} need ` +
        `${Math.max(0, match.target - match.runs)} more runs.`
      );

    default:
      return UNKNOWN_ANSWER;
  }
}

export async function askMatch(
  matchId,
  question
) {
  const match = await Match.findOne({
    matchId,
  }).lean();

  if (!match) {
    const error = new Error("Match not found");
    error.status = 404;
    throw error;
  }

  const intent = await classifyQuestion(
    question
  );

  const cycleFilter = {
    matchId,
    cycle: match.cycle,

    seq: {
      $lte: match.lastSeq,
    },
  };

  const inningsFilter = {
    ...cycleFilter,
    innings: match.innings,
  };

  let facts = null;
  let lastBall = null;
  let lastOver = null;

  if (
    intent === "top_scorer" ||
    intent === "top_bowler"
  ) {
    facts = await getMatchFacts(
      cycleFilter
    );
  }

  if (intent === "boundaries") {
    facts = await getMatchFacts(
      inningsFilter
    );
  }

  if (intent === "last_ball") {
    lastBall = await Ball.findOne(
      cycleFilter
    )
      .sort({ seq: -1 })
      .lean();
  }

  if (intent === "last_over") {
    lastOver = await Ball.findOne({
      ...inningsFilter,
      overClosed: true,
    })
      .sort({ seq: -1 })
      .lean();
  }

  const answer = renderMatchAnswer({
    intent,
    match,
    facts,
    lastBall,
    lastOver,
  });

  return {
    answer,
    intent,
    asOfSeq: match.lastSeq,
    cycle: match.cycle,
    source: "stored_match_data",
  };
}

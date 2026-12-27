import { completeJSON } from "./llm.js";

function deliveryDescription(ball) {
  if (ball.wicket) {
    return `Wicket! ${ball.totalRuns} runs from the delivery`;
  }

  if (ball.extraType === "wide") {
    return `Wide ball, adding ${ball.totalRuns} runs`;
  }

  if (ball.extraType === "no_ball") {
    return `No-ball, adding ${ball.totalRuns} runs`;
  }

  if (ball.batterRuns === 6) {
    return "Six runs";
  }

  if (ball.batterRuns === 4) {
    return "Four runs";
  }

  if (ball.totalRuns === 0) {
    return "Dot ball";
  }

  return `${ball.totalRuns} ${
    ball.totalRuns === 1 ? "run" : "runs"
  }`;
}

export function commentaryCandidates(ball) {
  const description = deliveryDescription(ball);

  const score =
    `${ball.battingTeam} ` +
    `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`;

  return [
    `${ball.bowler} to ${ball.batter}: ${description}. ${score}.`,

    `${description} from the delivery to ${ball.batter}. ${score}.`,

    `${score} after ${ball.bowler}'s delivery to ${ball.batter}: ${description}.`,
  ];
}

export async function generateBallCommentary(
  ball,
  llm = completeJSON
) {
  const candidates = commentaryCandidates(ball);

  try {
    const result = await llm({
      system: `
You are the commentary editor for a live cricket match.

Select the most engaging commentary line from the supplied options.

Rules:
- Use only the supplied ball information.
- Never invent a player, score, shot, location or statistic.
- Do not write new commentary text.
- Return exactly one JSON object containing an integer choice.
- The choice is a zero-based option index.

Example:
{"choice": 0}
      `.trim(),

      user: JSON.stringify({
        options: candidates,
      }),

      maxTokens: 40,
    });

    const choice = result?.choice;

    if (
      Number.isInteger(choice) &&
      choice >= 0 &&
      choice < candidates.length
    ) {
      return {
        commentary: candidates[choice],
        source: "llm",
      };
    }
  } catch {
    // Provider timeout, quota issue or invalid response.
  }

  return {
    commentary: candidates[0],
    source: "fallback",
  };
}

export async function generateInningsHighlights(
  candidates,
  llm = completeJSON
) {
  const fallback = {
    highlights: candidates.slice(0, 3),
    source: "fallback",
  };

  try {
    const result = await llm({
      system: `
You are a cricket innings summary editor.

Choose exactly three highlights from the supplied options.

Rules:
- Return three distinct zero-based option indexes.
- Always include index 0, which contains the final score.
- Do not create new text.
- Do not invent statistics.

Return only JSON:
{"choices": [0, 1, 2]}
      `.trim(),

      user: JSON.stringify({
        options: candidates,
      }),

      maxTokens: 60,
    });

    const choices = result?.choices;

    const valid =
      Array.isArray(choices) &&
      choices.length === 3 &&
      new Set(choices).size === 3 &&
      choices.includes(0) &&
      choices.every(
        (index) =>
          Number.isInteger(index) &&
          index >= 0 &&
          index < candidates.length
      );

    if (!valid) {
      return fallback;
    }

    return {
      highlights: choices.map(
        (index) => candidates[index]
      ),
      source: "llm",
    };
  } catch {
    return fallback;
  }
}

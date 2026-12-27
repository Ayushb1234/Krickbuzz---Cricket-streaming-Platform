import Ball from "../models/Ball.js";

export function formatCricketOvers(legalBalls) {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  return `${completedOvers}.${remainingBalls}`;
}

export function getRunRate(runs, legalBalls) {
  if (legalBalls === 0) {
    return 0;
  }

  return Number(
    ((runs * 6) / legalBalls).toFixed(2)
  );
}

export async function getMatchFacts(filter) {
  const [result] = await Ball.aggregate([
    {
      $match: filter,
    },

    {
      $facet: {
        batters: [
          {
            $group: {
              _id: {
                name: "$batter",
                team: "$battingTeam",
              },

              runs: {
                $sum: "$batterRuns",
              },
            },
          },

          {
            $sort: {
              runs: -1,
              "_id.name": 1,
            },
          },
        ],

        bowlers: [
          {
            $match: {
              wicket: true,
            },
          },

          {
            $group: {
              _id: {
                name: "$bowler",
                team: "$bowlingTeam",
              },

              wickets: {
                $sum: 1,
              },
            },
          },

          {
            $sort: {
              wickets: -1,
              "_id.name": 1,
            },
          },
        ],

        totals: [
          {
            $group: {
              _id: null,

              deliveries: {
                $sum: 1,
              },

              fours: {
                $sum: {
                  $cond: [
                    { $eq: ["$batterRuns", 4] },
                    1,
                    0,
                  ],
                },
              },

              sixes: {
                $sum: {
                  $cond: [
                    { $eq: ["$batterRuns", 6] },
                    1,
                    0,
                  ],
                },
              },

              totalRuns: {
                $sum: "$totalRuns",
              },
            },
          },
        ],
      },
    },
  ]);

  return {
    batters: result?.batters ?? [],

    bowlers: result?.bowlers ?? [],

    totals: result?.totals?.[0] ?? {
      deliveries: 0,
      fours: 0,
      sixes: 0,
      totalRuns: 0,
    },
  };
}

export function getLeaders(rows, field) {
  if (!rows.length) {
    return null;
  }

  const highest = Math.max(
    ...rows.map((row) => row[field])
  );

  const leaders = rows.filter(
    (row) => row[field] === highest
  );

  return {
    value: highest,

    names: leaders
      .map(
        (row) =>
          `${row._id.name} (${row._id.team})`
      )
      .join(", "),
  };
}

export function buildInningsFacts(ball, facts) {
  const batter = getLeaders(
    facts.batters,
    "runs"
  );

  const bowler = getLeaders(
    facts.bowlers,
    "wickets"
  );

  const score =
    `${ball.battingTeam} finished innings ` +
    `${ball.innings} at ` +
    `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} ` +
    `after ${formatCricketOvers(
      ball.scoreAfter.legalBalls
    )} overs.`;

  const scorer = batter
    ? `Leading scorer: ${batter.names}, ${batter.value} runs.`
    : "No batter scoring data is available.";

  const boundaries =
    `The innings included ` +
    `${facts.totals.fours} fours and ` +
    `${facts.totals.sixes} sixes.`;

  const wickets = bowler
    ? `Leading wicket-taker: ${bowler.names}, ${bowler.value} wickets.`
    : "No bowler wickets were recorded.";

  return [
    score,
    scorer,
    boundaries,
    wickets,
  ];
}

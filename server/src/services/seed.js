import Match from "../models/Match.js";

export const seedDemoMatch = async () => {
  const match = await Match.findOneAndUpdate(
    {
      matchId: "demo",
    },
    {
      $setOnInsert: {
        matchId: "demo",
        title: "India vs Australia",
        teamA: "India",
        teamB: "Australia",
        format: "T20",
        status: "live",
        cycle: 1,
        innings: 1,
        battingTeam: "India",
        bowlingTeam: "Australia",
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        maxOvers: 20,
        lastSeq: 0,
        target: null,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  console.log(`Demo match ready: ${match.matchId}`);

  return match;
};
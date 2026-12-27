import Prediction from "../models/Prediction.js";

import User from "../models/User.js";

import matchEvents from "./matchEvents.js";

export const getLeaderboard = async (
  matchId
) => {
  const results =
    await Prediction.aggregate([
      {
        $match: {
          matchId,

          status: "scored",
        },
      },

      {
        $group: {
          _id: "$userId",

          totalPoints: {
            $sum: "$points",
          },

          predictions: {
            $sum: 1,
          },

          correctPredictions: {
            $sum: {
              $cond: [
                {
                  $eq: ["$points", 10],
                },

                1,

                0,
              ],
            },
          },

          adjacentPredictions: {
            $sum: {
              $cond: [
                {
                  $eq: ["$points", 3],
                },

                1,

                0,
              ],
            },
          },
        },
      },

      {
        $sort: {
          totalPoints: -1,

          correctPredictions: -1,

          _id: 1,
        },
      },

      {
        $limit: 50,
      },

      {
        $lookup: {
          from: User.collection.name,

          localField: "_id",

          foreignField: "_id",

          as: "user",
        },
      },

      {
        $project: {
          _id: 0,

          userId: {
            $toString: "$_id",
          },

          name: {
            $ifNull: [
              {
                $arrayElemAt: [
                  "$user.name",
                  0,
                ],
              },

              "Former fan",
            ],
          },

          totalPoints: 1,

          points: "$totalPoints",

          predictions: 1,

          correctPredictions: 1,

          adjacentPredictions: 1,
        },
      },
    ]);

  return results.map(
    (entry, index) => ({
      rank: index + 1,

      ...entry,
    })
  );
};

export const publishLeaderboard =
  async (matchId, seq) => {
    // No need to query if no event consumer exists
    if (
      matchEvents.listenerCount(
        "match:update"
      ) === 0
    ) {
      return;
    }

    const leaderboard =
      await getLeaderboard(matchId);

    matchEvents.emit(
      "match:update",

      {
        type: "leaderboard",

        matchId,

        seq,

        leaderboard,
      }
    );
  };

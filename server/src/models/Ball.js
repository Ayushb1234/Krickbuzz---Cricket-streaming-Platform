import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
    },

    seq: {
      type: Number,
      required: true,
      min: 1,
    },

    cycle: {
      type: Number,
      required: true,
    },

    innings: {
      type: Number,
      required: true,
    },

    over: {
      type: Number,
      required: true,
    },

    ball: {
      type: Number,
      required: true,
    },

    battingTeam: {
      type: String,
      required: true,
    },

    bowlingTeam: {
      type: String,
      required: true,
    },

    batter: {
      type: String,
      required: true,
    },

    bowler: {
      type: String,
      required: true,
    },

    batterRuns: {
      type: Number,
      default: 0,
    },

    extraRuns: {
      type: Number,
      default: 0,
    },

    totalRuns: {
      type: Number,
      required: true,
    },

    extraType: {
      type: String,
      enum: ["none", "wide", "no_ball"],
      default: "none",
    },

    isLegal: {
      type: Boolean,
      required: true,
    },

    wicket: {
      type: Boolean,
      default: false,
    },

    outcome: {
      type: String,
      enum: [
        "dot",
        "single",
        "double",
        "triple",
        "four",
        "six",
        "wide",
        "no_ball",
        "wicket",
      ],
      required: true,
    },

    legalBallsBefore: {
      type: Number,
      required: true,
    },

    legalBallsAfter: {
      type: Number,
      required: true,
    },

    overRuns: {
      type: Number,
      required: true,
    },

    overComplete: {
      type: Boolean,
      default: false,
    },

    overClosed: {
      type: Boolean,
      default: false,
    },

    inningsComplete: {
      type: Boolean,
      default: false,
    },

    matchComplete: {
      type: Boolean,
      default: false,
    },

    scoreAfter: {
      runs: Number,
      wickets: Number,
      legalBalls: Number,
      overs: String,
      runRate: Number,
      target: Number,
    },

    commentary: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

ballSchema.index(
  {
    matchId: 1,
    seq: 1,
  },
  {
    unique: true,
  }
);

ballSchema.index({
  matchId: 1,
  cycle: 1,
  innings: 1,
  over: 1,
  seq: 1,
});

ballSchema.add({
  commentarySource: {
    type: String,
    enum: ["llm", "fallback"],
    default: null,
  },

  commentaryGeneratedAt: {
    type: Date,
    default: null,
  },

  inningsSummary: {
    type: new mongoose.Schema(
      {
        highlights: {
          type: [String],
          required: true,
        },

        source: {
          type: String,
          enum: ["llm", "fallback"],
          required: true,
        },

        generatedAt: {
          type: Date,
          required: true,
        },
      },
      { _id: false }
    ),
    default: null,
  },
});

ballSchema.index({
  commentary: 1,
  createdAt: -1,
});

ballSchema.index({
  inningsComplete: 1,
  createdAt: -1,
});

const Ball = mongoose.model(
  "Ball",
  ballSchema
);

export default Ball;

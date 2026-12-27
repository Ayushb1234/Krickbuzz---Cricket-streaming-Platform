import mongoose from "mongoose";

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    cycle: {
      type: Number,
      required: true,
      min: 1,
    },

    innings: {
      type: Number,
      required: true,
      min: 1,
      max: 2,
    },

    over: {
      type: Number,
      required: true,
      min: 1,
    },

    bucket: {
      type: String,
      enum: ["0-5", "6-10", "11+"],
      required: true,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "scored",
        "cancelled",
      ],
      default: "pending",
    },

    points: {
      type: Number,
      default: 0,
    },

    actualRuns: {
      type: Number,
      default: null,
    },

    actualBucket: {
      type: String,
      enum: ["0-5", "6-10", "11+", null],
      default: null,
    },

    settledSeq: {
      type: Number,
      default: null,
    },

    settledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// One prediction per user per over per match cycle
predictionSchema.index(
  {
    matchId: 1,
    cycle: 1,
    innings: 1,
    over: 1,
    userId: 1,
  },
  {
    unique: true,
  }
);

// Efficient over settlement
predictionSchema.index({
  matchId: 1,
  cycle: 1,
  innings: 1,
  over: 1,
  status: 1,
});

// Efficient leaderboard aggregation
predictionSchema.index({
  matchId: 1,
  status: 1,
  userId: 1,
});

// Personal prediction history
predictionSchema.index({
  matchId: 1,
  userId: 1,
  createdAt: -1,
});

const Prediction = mongoose.model(
  "Prediction",
  predictionSchema
);

export default Prediction;

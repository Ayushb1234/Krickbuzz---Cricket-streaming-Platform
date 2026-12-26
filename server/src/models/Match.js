import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
    },

    teamA: {
      type: String,
      required: true,
    },

    teamB: {
      type: String,
      required: true,
    },

    format: {
      type: String,
      enum: ["T20", "ODI", "TEST"],
      default: "T20",
    },

    status: {
      type: String,
      enum: ["live", "upcoming", "completed"],
      default: "live",
    },

    cycle: {
      type: Number,
      default: 1,
      min: 1,
    },

    innings: {
      type: Number,
      default: 1,
    },

    battingTeam: {
      type: String,
      required: true,
    },

    bowlingTeam: {
      type: String,
      required: true,
    },

    runs: {
      type: Number,
      default: 0,
      min: 0,
    },

    wickets: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },

    legalBalls: {
      type: Number,
      default: 0,
      min: 0,
    },

    maxOvers: {
      type: Number,
      default: 20,
    },

    lastSeq: {
      type: Number,
      default: 0,
      min: 0,
    },

    target: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;
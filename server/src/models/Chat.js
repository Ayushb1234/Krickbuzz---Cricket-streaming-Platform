import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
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

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },

    moderationSource: {
      type: String,
      enum: [
        "llm",
        "fallback",
      ],
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

chatSchema.index({
  matchId: 1,
  createdAt: -1,
  _id: -1,
});

chatSchema.index({
  userId: 1,
  createdAt: -1,
});

const Chat = mongoose.model(
  "Chat",
  chatSchema
);

export default Chat;

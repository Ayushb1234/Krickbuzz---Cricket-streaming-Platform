import Chat from "../models/Chat.js";

import {
  moderateChat,
} from "../ai/moderation.js";

import matchEvents from "./matchEvents.js";

const httpError = (
  status,

  message
) => {
  const error = new Error(message);

  error.status = status;

  return error;
};

export const publicChatMessage = (
  chat
) => ({
  id: chat._id.toString(),

  matchId: chat.matchId,

  userId: chat.userId.toString(),

  name: chat.name,

  text: chat.text,

  moderationSource:
    chat.moderationSource,

  createdAt: chat.createdAt,
});

export const createChatMessage =
  async ({
    matchId,

    user,

    text,
  }) => {
    const moderation =
      await moderateChat(text);

    if (
      moderation.decision === "block"
    ) {
      throw httpError(
        422,

        "Message blocked by moderation"
      );
    }

    if (
      moderation.decision ===
      "unavailable"
    ) {
      throw httpError(
        503,

        "Moderation temporarily unavailable. Please retry."
      );
    }

    const chat = await Chat.create({
      matchId,

      userId: user._id,

      name: user.name,

      text,

      moderationSource:
        moderation.source,
    });

    const message =
      publicChatMessage(chat);

    // Broadcast only after persistence succeeds
    try {
      matchEvents.emit(
        "match:update",

        {
          type: "chat",

          matchId,

          message,
        }
      );
    } catch (error) {
      console.error(
        "Chat broadcast failed:",

        error.message
      );
    }

    return message;
  };

export const getChatHistory = async (
  matchId,

  limit = 50
) => {
  const messages = await Chat.find({
    matchId,
  })
    .sort({
      createdAt: -1,

      _id: -1,
    })
    .limit(limit)
    .lean();

  return messages
    .reverse()
    .map(publicChatMessage);
};

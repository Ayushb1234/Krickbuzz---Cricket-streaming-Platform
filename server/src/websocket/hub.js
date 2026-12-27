import {
  WebSocketServer,
  WebSocket,
} from "ws";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import matchEvents from "../services/matchEvents.js";

const MAX_BUFFERED_EVENTS = 5000;

const MAX_SOCKET_BUFFER_BYTES =
  1024 * 1024;

export const createWebSocketHub = (server) => {
  const wss = new WebSocketServer({
    noServer: true,

    maxPayload: 16 * 1024,

    perMessageDeflate: false,
  });

  // matchId => Map<WebSocket, ClientState>
  const rooms = new Map();

  const addClient = (matchId, ws, since) => {
    if (!rooms.has(matchId)) {
      rooms.set(matchId, new Map());
    }

    const state = {
      ws,
      matchId,

      lastSent: since,

      replaying: true,

      pendingBalls: new Map(),

      pendingUpdates: [],
    };

    rooms.get(matchId).set(ws, state);

    return state;
  };

  const removeClient = (matchId, ws) => {
    const room = rooms.get(matchId);

    if (!room) {
      return;
    }

    room.delete(ws);

    if (room.size === 0) {
      rooms.delete(matchId);
    }
  };

  const canSend = (ws) => {
    if (ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    if (
      ws.bufferedAmount >
      MAX_SOCKET_BUFFER_BYTES
    ) {
      // Disconnect a slow client.
      // It can recover using its last received seq.
      ws.terminate();

      return false;
    }

    return true;
  };

  const sendRaw = (ws, message) => {
    if (!canSend(ws)) {
      return false;
    }

    ws.send(
      JSON.stringify(message),

      (error) => {
        if (error) {
          ws.terminate();
        }
      }
    );

    return true;
  };

  const sendLiveBall = (state, event) => {
    if (event.seq <= state.lastSent) {
      return true;
    }

    if (event.seq !== state.lastSent + 1) {
      // Never silently skip a delivery
      state.ws.close(
        1011,
        "Sequence gap; reconnect required"
      );

      return false;
    }

    const sent = sendRaw(
      state.ws,
      event
    );

    if (sent) {
      state.lastSent = event.seq;
    }

    return sent;
  };

  // Await replay sends to avoid flooding slow sockets.
  const sendReplayBall = async (
    state,
    ball
  ) => {
    if (ball.seq <= state.lastSent) {
      return;
    }

    if (ball.seq !== state.lastSent + 1) {
      throw new Error(
        "Missing sequence in replay"
      );
    }

    if (!canSend(state.ws)) {
      throw new Error(
        "WebSocket is unavailable"
      );
    }

    const message = JSON.stringify({
      ...ball,

      type: "ball",

      replay: true,
    });

    await new Promise((resolve, reject) => {
      state.ws.send(
        message,

        (error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        }
      );
    });

    state.lastSent = ball.seq;
  };

  // Receives committed ball events from Module 3
  const onBall = (ball) => {
    const room = rooms.get(ball.matchId);

    if (!room) {
      return;
    }

    const event = {
      ...ball,

      type: "ball",

      replay: false,

      publishedAt: Date.now(),
    };

    for (const state of room.values()) {
      if (state.replaying) {
        if (event.seq > state.lastSent) {
          state.pendingBalls.set(
            event.seq,
            event
          );
        }

        if (
          state.pendingBalls.size >
          MAX_BUFFERED_EVENTS
        ) {
          state.ws.terminate();
        }

        continue;
      }

      sendLiveBall(state, event);
    }
  };

  // Future chat, leaderboard and commentary updates
  const onMatchUpdate = (event) => {
    if (
      !event?.matchId ||
      !event.type ||
      event.type === "ball"
    ) {
      return;
    }

    const room = rooms.get(event.matchId);

    if (!room) {
      return;
    }

    for (const state of room.values()) {
      if (state.replaying) {
        state.pendingUpdates.push(event);

        if (
          state.pendingUpdates.length >
          MAX_BUFFERED_EVENTS
        ) {
          state.ws.terminate();
        }
      } else {
        sendRaw(state.ws, event);
      }
    }
  };

  const replayMissedBalls = async (
    state
  ) => {
    try {
      // Client is already subscribed before this query
      const match = await Match.findOne({
        matchId: state.matchId,
      })
        .select("lastSeq")
        .lean();

      if (!match) {
        state.ws.close(
          1008,
          "Match not found"
        );

        return;
      }

      // Fixed upper bound for this replay
      const watermark = match.lastSeq;

      if (state.lastSent > watermark) {
        state.ws.close(
          1008,
          "since ahead of match"
        );

        return;
      }

      const cursor = Ball.find({
        matchId: state.matchId,

        seq: {
          $gt: state.lastSent,
          $lte: watermark,
        },
      })
        .sort({
          seq: 1,
        })
        .lean()
        .cursor({
          batchSize: 250,
        });

      // First send persisted history in order
      for await (const ball of cursor) {
        await sendReplayBall(
          state,
          ball
        );
      }

      if (state.lastSent !== watermark) {
        throw new Error(
          "Incomplete persisted replay"
        );
      }

      if (!canSend(state.ws)) {
        return;
      }

      // Then flush live events received during replay
      const pending = [
        ...state.pendingBalls.values(),
      ].sort(
        (a, b) => a.seq - b.seq
      );

      for (const event of pending) {
        const sent = sendLiveBall(
          state,
          {
            ...event,

            replay: true,
          }
        );

        if (!sent) {
          return;
        }
      }

      state.pendingBalls.clear();

      // No await between draining and switching to live.
      // Therefore no other JS callback can interleave here.
      state.replaying = false;

      sendRaw(state.ws, {
        type: "ready",

        matchId: state.matchId,

        lastSeq: state.lastSent,
      });

      for (
        const update of state.pendingUpdates
      ) {
        sendRaw(
          state.ws,
          update
        );
      }

      state.pendingUpdates = [];

      console.log(
        `[WS] ${state.matchId} client ready at seq ${state.lastSent}`
      );
    } catch (error) {
      console.error(
        "WebSocket replay failed:",
        error.message
      );

      if (
        state.ws.readyState ===
        WebSocket.OPEN
      ) {
        state.ws.close(
          1011,
          "Replay failed; reconnect"
        );
      }
    }
  };

  const onUpgrade = (
    request,
    socket,
    head
  ) => {
    let url;

    try {
      url = new URL(
        request.url,
        "http://localhost"
      );
    } catch {
      socket.destroy();
      return;
    }

    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    const matchId =
      url.searchParams.get("matchId");

    const rawSince =
      url.searchParams.get("since") ?? "0";

    if (
      !matchId ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(matchId) ||
      !/^\d+$/.test(rawSince)
    ) {
      socket.end(
        "HTTP/1.1 400 Bad Request\r\n" +
        "Connection: close\r\n\r\n"
      );

      return;
    }

    const since = Number(rawSince);

    if (!Number.isSafeInteger(since)) {
      socket.end(
        "HTTP/1.1 400 Bad Request\r\n" +
        "Connection: close\r\n\r\n"
      );

      return;
    }

    wss.handleUpgrade(
      request,
      socket,
      head,

      (ws) => {
        ws.isAlive = true;

        // Subscribe immediately, before awaiting MongoDB
        const state = addClient(
          matchId,
          ws,
          since
        );

        ws.on("pong", () => {
          ws.isAlive = true;
        });

        ws.on("error", () => {
          ws.terminate();
        });

        ws.on("close", () => {
          removeClient(
            matchId,
            ws
          );
        });

        // All user writes remain protected REST requests
        ws.on("message", () => {
          // This socket is a read-only event stream.
        });

        void replayMissedBalls(state);
      }
    );
  };

  server.on(
    "upgrade",
    onUpgrade
  );

  matchEvents.on(
    "ball",
    onBall
  );

  matchEvents.on(
    "match:update",
    onMatchUpdate
  );

  // Detect connections which silently lost their network
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }

      if (
        ws.readyState !== WebSocket.OPEN
      ) {
        continue;
      }

      ws.isAlive = false;

      ws.ping();
    }
  }, 15000);

  heartbeat.unref();

  return {
    close() {
      clearInterval(heartbeat);

      server.off(
        "upgrade",
        onUpgrade
      );

      matchEvents.off(
        "ball",
        onBall
      );

      matchEvents.off(
        "match:update",
        onMatchUpdate
      );

      for (const ws of wss.clients) {
        ws.terminate();
      }

      rooms.clear();

      wss.close();
    },
  };
};

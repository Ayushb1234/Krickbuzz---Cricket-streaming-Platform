import "dotenv/config";

import http from "node:http";
import mongoose from "mongoose";

import app from "./app.js";

import {
  connectDB,
} from "./config/db.js";

import Match from "./models/Match.js";
import User from "./models/User.js";
import Ball from "./models/Ball.js";
import Prediction from "./models/Prediction.js";
import Chat from "./models/Chat.js";

import {
  seedDemoMatch,
} from "./services/seed.js";

import {
  assertAuthConfig,
} from "./utils/auth.js";

import {
  startSimulator,
  stopSimulator,
} from "./services/simulator.js";

import {
  createWebSocketHub,
} from "./websocket/hub.js";

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

const wsHub = createWebSocketHub(server);

const startServer = async () => {
  try {
    assertAuthConfig();

    await connectDB();

    await Match.init();
    await User.init();
    await Ball.init();
    await Prediction.init();
    await Chat.init();

    await seedDemoMatch();

    server.listen(PORT, "0.0.0.0", () => {
      console.log("--------------------------------");
      console.log("Krikbuzz Live API is running");
      console.log(`Port: ${PORT}`);

      console.log(
        `Health: http://localhost:${PORT}/api/health`
      );

      console.log("--------------------------------");

      console.log(
        `WebSocket: ws://localhost:${PORT}/ws?matchId=demo&since=0`
      );

      startSimulator();
    });
  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    await mongoose.disconnect().catch(
      () => {}
    );

    process.exit(1);
  }
};

let shuttingDown = false;

const shutdown = (signal) => {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(
    `${signal} received. Shutting down...`
  );

  const simulatorStopped = stopSimulator();

  wsHub.close();

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 10000);

  timeout.unref();

  server.close(async () => {
    try {
      await simulatorStopped;

      await mongoose.disconnect();

      clearTimeout(timeout);

      console.log(
        "Server and database disconnected"
      );

      process.exit(0);
    } catch (error) {
      console.error(error.message);

      process.exit(1);
    }
  });
};

process.on(
  "SIGTERM",
  () => shutdown("SIGTERM")
);

process.on(
  "SIGINT",
  () => shutdown("SIGINT")
);

server.on("error", (error) => {
  console.error(
    "HTTP server error:",
    error.message
  );

  process.exit(1);
});

startServer();

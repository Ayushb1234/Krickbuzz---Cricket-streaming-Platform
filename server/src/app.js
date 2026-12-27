import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import healthRoutes from "./routes/health.routes.js";
import matchRoutes from "./routes/match.routes.js";
import authRoutes from "./routes/auth.routes.js";

import {
  notFound,
  errorHandler,
} from "./middleware/error.js";

const app = express();

const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim());

// Security middleware
app.use(helmet());

// Cross-origin requests
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Parse JSON request bodies
app.use(express.json({ limit: "100kb" }));

// Request logging
app.use(
  morgan(
    process.env.NODE_ENV === "production"
      ? "combined"
      : "dev"
  )
);

// API routes
app.use("/api/health", healthRoutes);
app.use("/api/matches", matchRoutes);
// API routes
app.use("/api/auth", authRoutes);
// Root endpoint
app.get("/", (req, res) => {
  res.json({
    name: "Krikbuzz Live API",
    version: "1.0.0",
    status: "running",
  });
});

// Error handling must remain at the end
app.use(notFound);
app.use(errorHandler);

export default app;
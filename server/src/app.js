import fs from "node:fs";
import path from "node:path";

import {
  fileURLToPath,
} from "node:url";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import healthRoutes from "./routes/health.routes.js";
import matchRoutes from "./routes/match.routes.js";
import authRoutes from "./routes/auth.routes.js";
import pushRoutes from "./routes/push.routes.js";

import {
  notFound,
  errorHandler,
} from "./middleware/error.js";

const app = express();

// Number of proxies in front of the server, so rate limits
// use the visitor's own IP address. Leave empty locally.
const proxyHops = Number(process.env.TRUST_PROXY);

if (Number.isInteger(proxyHops) && proxyHops > 0) {
  app.set("trust proxy", proxyHops);
}

const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim());

// Security middleware
const configuredOrigin =
  process.env.PUBLIC_URL ||
  process.env.RENDER_EXTERNAL_URL;

const socketOrigin =
  configuredOrigin
    ?.replace(/^https:/, "wss:")
    .replace(/^http:/, "ws:")
    .replace(/\/+$/, "");

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: [
          "'self'",

          ...(socketOrigin
            ? [socketOrigin]
            : [
                "wss:",
                "ws://localhost:5000",
              ]),
        ],
      },
    },
  })
);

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

app.get("/api/clock", (req, res) => {
  res.set("Cache-Control", "no-store");

  res.json({
    now: Date.now(),
  });
});

app.use("/api/matches", matchRoutes);
// API routes
app.use("/api/auth", authRoutes);
app.use("/api/push", pushRoutes);

const clientDist = fileURLToPath(
  new URL(
    "../../client/dist/",
    import.meta.url
  )
);

if (process.env.NODE_ENV === "production") {
  if (fs.existsSync(
    path.join(
      clientDist,
      "index.html"
    )
  )) {
    app.use(
      express.static(
        clientDist,

        {
          index: false,

          setHeaders(res, filePath) {
            if (
              /(?:sw\.js|index\.html|manifest\.webmanifest)$/
                .test(filePath)
            ) {
              res.setHeader(
                "Cache-Control",

                "no-cache"
              );
            }
          },
        }
      )
    );

    // SPA navigation fallback.
    // Never return HTML for unknown API routes.
    app.use((req, res, next) => {
      if (
        !["GET", "HEAD"].includes(req.method) ||
        /^\/api(?:\/|$)/.test(req.path) ||
        /^\/ws(?:\/|$)/.test(req.path) ||
        path.extname(req.path) ||
        !req.accepts("html")
      ) {
        return next();
      }

      res.setHeader(
        "Cache-Control",
        "no-cache"
      );

      return res.sendFile(
        path.join(
          clientDist,
          "index.html"
        )
      );
    });

    console.log(
      "[Frontend] Serving React production build"
    );
  } else {
    console.warn(
      "[Frontend] Production build missing"
    );
  }
}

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
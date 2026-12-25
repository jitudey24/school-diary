import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { requestContext } from "./middleware/requestContext.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { authHandler } from "./modules/auth/better-auth.js";
import { apiRouter } from "./routes/index.js";

/**
 * Express app assembly — exported without listening so integration
 * tests can drive it with supertest (docs/08 §11).
 *
 * Middleware order (docs/08 §5):
 * requestContext → helmet → cors → json → rate-limit → routes → 404 → error
 */
export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(requestContext);
  app.use(helmet());

  const allowedOrigins = env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin/no-origin (curl, server-side) and allowlisted origins only
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "1mb" }));

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => {
        const existing = (req as express.Request).id;
        return existing ?? "unknown";
      },
      autoLogging: env.NODE_ENV !== "test",
    }),
  );

  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  // --- Routes ---
  app.get("/", (_req, res) => {
    res.json({ name: "school-diary-api", version: "0.1.0", apiPrefix: "/api/v1" });
  });
  app.use("/health", healthRouter);

  // Better Auth endpoints (sign-in/sign-out/session/…) — must come AFTER
  // express.json so better-call sees the parsed body (docs/10 §4).
  app.use("/api/auth", authHandler);

  // Business API (docs/06 §2–5) — every route guards itself with authGuard.
  app.use("/api/v1", apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

import mongoose from "mongoose";
import { mongoUri } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { ensureIndexes } from "./indexes.js";

const RETRY_MS = 10_000;
const SERVER_SELECTION_TIMEOUT_MS = 5_000;

let retryTimer: NodeJS.Timeout | undefined;
let shuttingDown = false;

/** Health endpoint probe (docs/13 §1): readyState 1 = connected */
export function isDbUp(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Connect to MongoDB. Never crashes the process on failure —
 * retries in the background and reports `db: "down"` on /health
 * until a connection succeeds (docs/13 §8).
 */
export async function connectDb(): Promise<void> {
  if (shuttingDown) return;
  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
    });
    await ensureIndexes();
    logger.info("mongodb connected");
  } catch (err) {
    logger.error({ err }, "mongodb connection failed — retrying in background");
    scheduleRetry();
  }
}

function scheduleRetry(): void {
  if (retryTimer || shuttingDown) return;
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void connectDb();
  }, RETRY_MS);
  retryTimer.unref();
}

/** Graceful shutdown helper (called from index.ts) */
export async function disconnectDb(): Promise<void> {
  shuttingDown = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  if (isDbUp()) {
    await mongoose.disconnect();
    logger.info("mongodb disconnected");
  }
}

mongoose.connection.on("connected", () => {
  logger.info("mongodb connection established");
});
mongoose.connection.on("disconnected", () => {
  if (!shuttingDown) {
    logger.warn("mongodb disconnected — scheduling reconnect");
    scheduleRetry();
  }
});
mongoose.connection.on("error", (err) => {
  logger.error({ err }, "mongodb connection error");
});

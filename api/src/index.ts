import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { connectDb, disconnectDb } from "./db/connection.js";
import { logger } from "./lib/logger.js";

const app = createApp();

const server = app.listen(env.API_PORT, () => {
  logger.info(`school-diary api listening on http://localhost:${env.API_PORT} (${env.NODE_ENV})`);
});

// Non-blocking DB connect: server starts even if Mongo is unreachable;
// /health reports db:"down" until the connection succeeds (docs/13 §1).
void connectDb();

function shutdown(signal: string): void {
  logger.info({ signal }, "shutting down");
  const forceExit = setTimeout(() => {
    logger.error("forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async () => {
    await disconnectDb();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "unhandled promise rejection");
});

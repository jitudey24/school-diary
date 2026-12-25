import { Router } from "express";
import { isDbUp } from "../db/connection.js";

export const healthRouter = Router();

/**
 * GET /health — liveness + database status (docs/13 §1, AC-0 #1).
 * Always 200 while the process is alive; `db` reports connection state
 * so orchestrators/uptime checks can distinguish partial outages.
 */
healthRouter.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    db: isDbUp() ? "up" : "down",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

/**
 * Assigns a correlation id to every request and echoes it as x-request-id.
 * Runs before pino-http so access logs carry the same id.
 */
export const requestContext: RequestHandler = (req, res, next) => {
  const incoming = req.headers["x-request-id"];
  req.id = typeof incoming === "string" && incoming.length > 0 ? incoming : randomUUID();
  res.setHeader("x-request-id", req.id);
  next();
};

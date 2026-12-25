import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { ERROR_CODES } from "../config/constants.js";
import { ApiError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

/**
 * Central error handler — the ONLY place that formats the unified
 * `{ error: { code, message, details? } }` envelope (docs/06 §1, docs/08 §6).
 * Stack traces never leave the server in production (NFR-18).
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // Typed application errors
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  // Zod validation failures → 422 with field details
  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "Invalid request",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  // Malformed JSON body (body-parser SyntaxError with status 400)
  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: { code: ERROR_CODES.BAD_REQUEST, message: "Malformed JSON body" },
    });
    return;
  }

  // Unknown error → log fully, respond generically
  logger.error({ err, requestId: req.id, path: req.path, method: req.method }, "unhandled error");
  res.status(500).json({
    error: {
      code: ERROR_CODES.INTERNAL,
      message:
        env.NODE_ENV === "production" ? "Internal server error" : String(err?.message ?? err),
    },
  });
};

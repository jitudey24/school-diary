import pino from "pino";
import { env } from "../config/env.js";

/**
 * Structured JSON logger with secret redaction (docs/08 §9, NFR-02/NFR-06).
 * Never log passwords, tokens, or cookies.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "password",
      "*.password",
      "newPassword",
      "*.newPassword",
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.token",
    ],
    censor: "[REDACTED]",
  },
});

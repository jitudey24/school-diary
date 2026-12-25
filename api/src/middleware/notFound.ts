import type { RequestHandler } from "express";
import { ERROR_CODES } from "../config/constants.js";

/** 404 for any unmatched route, in the unified envelope. */
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: ERROR_CODES.NOT_FOUND,
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
};

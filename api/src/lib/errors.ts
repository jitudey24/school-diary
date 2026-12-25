import { ERROR_CODES, type ErrorCode } from "../config/constants.js";

/**
 * Typed application errors — the ONLY types the error handler formats
 * into the unified envelope (docs/08 §6).
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const unauthenticated = (message = "Authentication required") =>
  new ApiError(401, ERROR_CODES.UNAUTHENTICATED, message);

export const forbidden = (message = "Not permitted") =>
  new ApiError(403, ERROR_CODES.FORBIDDEN, message);

export const notFound = (message = "Resource not found") =>
  new ApiError(404, ERROR_CODES.NOT_FOUND, message);

export const conflict = (message: string) => new ApiError(409, ERROR_CODES.CONFLICT, message);

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, ERROR_CODES.BAD_REQUEST, message, details);

export const validationFailed = (message = "Invalid request", details?: unknown) =>
  new ApiError(422, ERROR_CODES.VALIDATION_FAILED, message, details);

export const serviceUnavailable = (message = "Service temporarily unavailable") =>
  new ApiError(503, ERROR_CODES.SERVICE_UNAVAILABLE, message);

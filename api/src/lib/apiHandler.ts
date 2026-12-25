import type { RequestHandler } from "express";

/**
 * Thin async wrapper: promise rejections flow to the central error handler
 * (docs/08 §7). Controllers stay HTTP-thin — parse input, call service, shape
 * the `{ data }` envelope (docs/06 §1).
 */
type AsyncHandler = (
  req: Parameters<RequestHandler>[0],
  res: Parameters<RequestHandler>[1],
) => Promise<void>;

export function apiHandler(handler: AsyncHandler): RequestHandler {
  return (req, res, next) => {
    handler(req, res).catch(next);
  };
}

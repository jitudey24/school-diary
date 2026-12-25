import type { RequestHandler } from "express";
import { forbidden, unauthenticated } from "../lib/errors.js";
import type { Role } from "../types/actor.js";

/** Role gate (docs/03 §4 layer 1). Requires authGuard first. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    const user = req.user;
    if (!user) {
      next(unauthenticated());
      return;
    }
    if (!roles.includes(user.role)) {
      next(forbidden());
      return;
    }
    next();
  };

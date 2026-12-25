import type { RequestHandler } from "express";
import { forbidden, unauthenticated } from "../lib/errors.js";
import { hasCapability } from "../lib/capabilities.js";

/**
 * Capability gate (docs/03 §2.2 matrix, layer 1 of 4).
 * Requires authGuard to have run first.
 */
export const requireCapability =
  (capability: string): RequestHandler =>
  (req, _res, next) => {
    const user = req.user;
    if (!user) {
      next(unauthenticated());
      return;
    }
    if (!hasCapability(user.role, capability)) {
      next(forbidden());
      return;
    }
    next();
  };

/** Allows any of several capabilities (e.g. a read endpoint open to 4 roles). */
export const requireAnyCapability =
  (...capabilities: string[]): RequestHandler =>
  (req, _res, next) => {
    const user = req.user;
    if (!user) {
      next(unauthenticated());
      return;
    }
    if (!capabilities.some((capability) => hasCapability(user.role, capability))) {
      next(forbidden());
      return;
    }
    next();
  };

import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { getAuth } from "../modules/auth/better-auth.js";
import { hydrateActor } from "../lib/scope.js";
import { unauthenticated } from "../lib/errors.js";

/**
 * authGuard (docs/03 §4 layer 1, docs/10 §4): Better Auth session → req.user.
 * The role is read live from the `users` collection per request (never from
 * the cookie), then the actor's own student/teacher IDs are hydrated for scoping.
 * No session → 401 UNAUTHENTICATED. Put BEFORE requireRole/requireCapability.
 */
export const authGuard: RequestHandler = async (req, _res, next) => {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session?.user) {
      next(unauthenticated());
      return;
    }
    req.user = await hydrateActor(session.user, req.headers);
    next();
  } catch (err) {
    next(err);
  }
};

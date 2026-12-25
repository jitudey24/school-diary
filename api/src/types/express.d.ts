import type { ActorContext } from "./actor.js";

declare global {
  namespace Express {
    interface Request {
      /** Correlation id set per request (also echoed as x-request-id) */
      id: string;
      /** Authenticated actor — set by authGuard; undefined on public routes. */
      user?: ActorContext;
    }
  }
}

export {};

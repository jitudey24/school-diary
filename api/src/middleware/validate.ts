import type { RequestHandler } from "express";
import type { ZodType } from "zod";

export type ValidateSchemas = {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
};

/**
 * Zod validation at the route level (docs/10 §6 — strict schemas → 422 with
 * `details[]`, thrown as ZodError and formatted by the central error handler).
 * Controllers read the parsed values from req.body/req.params/req.query;
 * those reads are type-cast only (parsing already happened here).
 */
export function validate(schemas: ValidateSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params) as typeof req.params;
      }
      if (schemas.query) {
        // req.query is a prototype getter in Express 4 — shadow it with the parsed value.
        Object.defineProperty(req, "query", {
          value: schemas.query.parse(req.query),
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

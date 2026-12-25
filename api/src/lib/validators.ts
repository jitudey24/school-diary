import { z } from "zod";

/** MongoDB ObjectId string (docs/06 §1 — IDs are ObjectId strings). */
export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

/** `:id` route param validated as an ObjectId. */
export const idParamsSchema = z.object({ id: objectIdSchema });

/** Date-only query/body value (docs/06 §1 — YYYY-MM-DD). */
export const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

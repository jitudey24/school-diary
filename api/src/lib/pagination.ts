import { z } from "zod";

/** Shared pagination query (docs/06 §1: ?page=1&limit=20, max 100). */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const paginate = (query: PaginationQuery): { skip: number; limit: number } => ({
  skip: (query.page - 1) * query.limit,
  limit: query.limit,
});

export const listMeta = (
  query: PaginationQuery,
  total: number,
): { page: number; limit: number; total: number } => ({
  page: query.page,
  limit: query.limit,
  total,
});

/** Shared `page/limit` + `q` search shape for list endpoints. */
export const listQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(200).optional(),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/** Escape user input before building a RegExp (prevents ReDoS/injection). */
export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

import { z } from "zod";
import { objectIdSchema } from "../../lib/validators.js";
import { listQuerySchema } from "../../lib/pagination.js";
import { ROLES } from "../../types/actor.js";

export const listUsersQuerySchema = listQuerySchema.extend({
  role: z.enum(ROLES).optional(),
});

export const userIdParamsSchema = z.object({ id: objectIdSchema });

/** POST /users (docs/06 §3) — initial password set by the admin (FR-AUTH-01:
 *  sign-up is disabled; accounts are provisioned here, min 8 chars per
 *  Better Auth policy). Password never appears in any response DTO. */
export const createUserSchema = z.strictObject({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  role: z.enum(ROLES),
  password: z.string().min(8).max(128),
});

export const updateUserSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.email().max(254).optional(),
    role: z.enum(ROLES).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

export const listAuditQuerySchema = listQuerySchema.extend({
  action: z.string().trim().min(1).max(64).optional(),
  entity: z.string().trim().min(1).max(64).optional(),
  fromDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
    .optional(),
  toDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
    .optional(),
});

/** PATCH /me — only name/email are self-editable (role is admin-only). */
export const updateMeSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.email().max(254).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListAuditQuery = z.infer<typeof listAuditQuerySchema>;
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

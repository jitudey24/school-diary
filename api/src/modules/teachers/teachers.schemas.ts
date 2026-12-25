import { z } from "zod";
import { dateOnlySchema, objectIdSchema } from "../../lib/validators.js";
import { listQuerySchema } from "../../lib/pagination.js";

export const listTeachersQuerySchema = listQuerySchema.extend({
  status: z.enum(["active", "inactive"]).optional(),
});

/** POST /teachers — creates the login user (role=teacher) + the teacher record. */
export const createTeacherSchema = z.strictObject({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  /** Initial credential for the linked user account (min 8 per policy). */
  password: z.string().min(8).max(128),
  employeeId: z.string().trim().min(1).max(64),
  phone: z.string().trim().max(32).optional(),
  subjects: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  joiningDate: dateOnlySchema.optional(),
});

/** PATCH /teachers/:id — email changes propagate to the linked user account. */
export const updateTeacherSchema = z
  .strictObject({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    email: z.email().max(254).optional(),
    employeeId: z.string().trim().min(1).max(64).optional(),
    phone: z.string().trim().max(32).optional(),
    subjects: z.array(z.string().trim().min(1).max(80)).min(1).max(20).optional(),
    joiningDate: dateOnlySchema.optional(),
    status: z.enum(["active", "inactive"]).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

export const teacherIdParamsSchema = z.object({ id: objectIdSchema });

export type ListTeachersQuery = z.infer<typeof listTeachersQuerySchema>;
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;

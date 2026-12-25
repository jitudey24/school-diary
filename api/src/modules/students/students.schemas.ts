import { z } from "zod";
import { objectIdSchema, dateOnlySchema } from "../../lib/validators.js";
import { listQuerySchema } from "../../lib/pagination.js";

export const GENDERS = ["male", "female", "other"] as const;
export const RELATIONS = ["father", "mother", "guardian", "other"] as const;

/** GET /students — filters per docs/06 §4. */
export const listStudentsQuerySchema = listQuerySchema.extend({
  sectionId: objectIdSchema.optional(),
  status: z.enum(["active", "archived"]).optional(),
  admissionNo: z.string().trim().min(1).max(64).optional(),
});

/** POST /students (docs/06 §4 example). */
export const createStudentSchema = z.strictObject({
  admissionNo: z.string().trim().min(1).max(64),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  dob: dateOnlySchema.optional(),
  gender: z.enum(GENDERS).optional(),
  currentSectionId: objectIdSchema,
  academicYear: z.string().trim().min(4).max(20).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(300).optional(),
  photoUrl: z.string().url().max(500).optional(),
  /** Optional link to a login account (Q-17 — user with role=student). */
  userId: objectIdSchema.optional(),
});

/** PATCH /students/:id — at least one field. */
export const updateStudentSchema = createStudentSchema
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

/** POST /students/:id/guardians (docs/06 §4). */
export const linkGuardianSchema = z.strictObject({
  userId: objectIdSchema,
  relation: z.enum(RELATIONS),
  isPrimary: z.boolean().default(false),
});

export const studentIdParamsSchema = z.object({ id: objectIdSchema });
export const guardianLinkParamsSchema = z.object({ id: objectIdSchema, linkId: objectIdSchema });

export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type LinkGuardianInput = z.infer<typeof linkGuardianSchema>;

import { z } from "zod";
import { objectIdSchema } from "../../lib/validators.js";
import { listQuerySchema } from "../../lib/pagination.js";

export const ASSIGNMENT_ROLES = ["classTeacher", "subjectTeacher"] as const;

export const academicYearSchema = z.string().trim().min(4).max(20);

export const createClassSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  academicYear: academicYearSchema,
  order: z.number().int().min(0).max(999).optional(),
});

export const updateClassSchema = createClassSchema
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

export const createSectionSchema = z.strictObject({
  classId: objectIdSchema,
  name: z.string().trim().min(1).max(40),
  academicYear: academicYearSchema.optional(),
  classTeacherId: objectIdSchema.optional(),
});

export const updateSectionSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(40).optional(),
    academicYear: academicYearSchema.optional(),
    classTeacherId: objectIdSchema.nullable().optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Provide at least one field to update",
  });

/** POST /teacher-assignments (docs/06 §5 example). */
export const createAssignmentSchema = z.strictObject({
  teacherId: objectIdSchema,
  sectionId: objectIdSchema,
  subject: z.string().trim().min(1).max(80),
  role: z.enum(ASSIGNMENT_ROLES).default("subjectTeacher"),
  academicYear: academicYearSchema.optional(),
});

export const rosterQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
});

export const classIdParamsSchema = z.object({ id: objectIdSchema });
export const sectionIdParamsSchema = z.object({ id: objectIdSchema });
export const assignmentIdParamsSchema = z.object({ id: objectIdSchema });

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type RosterQuery = z.infer<typeof rosterQuerySchema>;
export type ListSectionsQuery = z.infer<typeof listQuerySchema>;

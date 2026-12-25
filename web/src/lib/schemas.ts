import { z } from "zod";

/**
 * Form schemas mirroring the backend Zod contracts (docs/07 §4.3).
 * The BACKEND remains authoritative — these only give instant feedback and
 * shape the request body. Empty optional inputs become `undefined`.
 */

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const ROLES = ["admin", "teacher", "student", "parent", "coordinator"] as const;

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.email("Enter a valid email"),
  role: z.enum(ROLES, { message: "Pick a role" }),
  password: z.string().min(8, "Minimum 8 characters").max(128),
});
export type CreateUserValues = z.infer<typeof createUserSchema>;

export const createStudentSchema = z.object({
  admissionNo: z.string().trim().min(1, "Admission number is required").max(64),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  dob: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  ),
  gender: z.preprocess(emptyToUndefined, z.enum(["male", "female", "other"]).optional()),
  currentSectionId: z.string().min(1, "Section is required"),
  academicYear: z.preprocess(emptyToUndefined, z.string().trim().min(4).max(20).optional()),
  phone: z.preprocess(emptyToUndefined, z.string().trim().max(32).optional()),
  address: z.preprocess(emptyToUndefined, z.string().trim().max(300).optional()),
  userId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
});
export type CreateStudentValues = z.infer<typeof createStudentSchema>;

export const createTeacherSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Minimum 8 characters").max(128),
  employeeId: z.string().trim().min(1, "Employee ID is required").max(64),
  phone: z.preprocess(emptyToUndefined, z.string().trim().max(32).optional()),
  /** Comma-separated in the form → array for the API. */
  subjects: z
    .string()
    .trim()
    .min(1, "At least one subject")
    .transform((value) =>
      value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .refine((list) => list.length >= 1 && list.length <= 20, "1–20 subjects"),
  joiningDate: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  ),
});
export type CreateTeacherValues = z.infer<typeof createTeacherSchema>;

export const createClassSchema = z.object({
  name: z.string().trim().min(1, "Class name is required").max(80),
  academicYear: z.string().trim().min(4, "e.g. 2026-2027").max(20),
  order: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).max(999).optional()),
});
export type CreateClassValues = z.infer<typeof createClassSchema>;

export const createSectionSchema = z.object({
  name: z.string().trim().min(1, "Section name is required").max(40),
  academicYear: z.preprocess(emptyToUndefined, z.string().trim().min(4).max(20).optional()),
  classTeacherId: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
});
export type CreateSectionValues = z.infer<typeof createSectionSchema>;

export const linkGuardianSchema = z.object({
  userId: z.string().min(1, "Pick a parent user"),
  relation: z.enum(["father", "mother", "guardian", "other"], { message: "Pick a relation" }),
  isPrimary: z.boolean().default(false),
});
export type LinkGuardianValues = z.infer<typeof linkGuardianSchema>;

export const createAssignmentSchema = z.object({
  teacherId: z.string().min(1, "Pick a teacher"),
  sectionId: z.string().min(1, "Pick a section"),
  subject: z.string().trim().min(1, "Subject is required").max(80),
  role: z.enum(["classTeacher", "subjectTeacher"]).default("subjectTeacher"),
  academicYear: z.preprocess(emptyToUndefined, z.string().trim().min(4).max(20).optional()),
});
export type CreateAssignmentValues = z.infer<typeof createAssignmentSchema>;

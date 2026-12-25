import mongoose from "mongoose";
import { logger } from "../lib/logger.js";

/**
 * ensureIndexes on boot (docs/05 §5 Index & Integrity Checklist, docs/08 §2).
 * Raw-collection modules (students/classes/teachers/users reads) depend on
 * these for uniqueness — services ALSO pre-check for friendly 409s, but the
 * index is the race-proof enforcement. Every creation is best-effort: an
 * existing index with the same keys is a no-op; conflicts are logged loudly.
 */

type IndexSpec = {
  collection: string;
  key: Record<string, 1 | -1 | "text">;
  options?: {
    unique?: boolean;
    name?: string;
    partialFilterExpression?: Record<string, unknown>;
    sparse?: boolean;
  };
};

const SPECS: IndexSpec[] = [
  // ── Auth collections (Better Auth, docs/05 §3) ───────────────────────────
  { collection: "users", key: { email: 1 }, options: { unique: true, name: "users_email_unique" } },
  {
    collection: "sessions",
    key: { token: 1 },
    options: { unique: true, name: "sessions_token_unique" },
  },
  { collection: "sessions", key: { userId: 1 }, options: { name: "sessions_user_idx" } },
  { collection: "accounts", key: { userId: 1 }, options: { name: "accounts_user_idx" } },
  {
    collection: "accounts",
    key: { providerId: 1, accountId: 1 },
    options: { unique: true, name: "accounts_provider_account_unique" },
  },

  // ── Domain collections (docs/05 §4) ──────────────────────────────────────
  {
    collection: "students",
    key: { admissionNo: 1 },
    options: { unique: true, name: "students_admissionNo_unique" },
  },
  {
    collection: "students",
    key: { currentSectionId: 1 },
    options: { name: "students_section_idx" },
  },
  { collection: "students", key: { status: 1 }, options: { name: "students_status_idx" } },
  {
    collection: "students",
    key: { firstName: "text", lastName: "text" },
    options: { name: "students_name_text" },
  },

  {
    collection: "teachers",
    key: { userId: 1 },
    options: { unique: true, name: "teachers_userId_unique" },
  },
  {
    collection: "teachers",
    key: { employeeId: 1 },
    options: { unique: true, name: "teachers_employeeId_unique" },
  },
  { collection: "teachers", key: { status: 1 }, options: { name: "teachers_status_idx" } },

  {
    collection: "classes",
    key: { name: 1, academicYear: 1 },
    options: { unique: true, name: "classes_name_year_unique" },
  },

  {
    collection: "sections",
    key: { classId: 1, name: 1, academicYear: 1 },
    options: { unique: true, name: "sections_class_name_year_unique" },
  },
  {
    collection: "sections",
    key: { classTeacherId: 1 },
    options: { name: "sections_classTeacher_idx" },
  },

  {
    collection: "teacherAssignments",
    key: { teacherId: 1, sectionId: 1, subject: 1, academicYear: 1 },
    options: { unique: true, name: "assignments_tuple_unique" },
  },
  {
    collection: "teacherAssignments",
    key: { sectionId: 1, active: 1 },
    options: { name: "assignments_section_active_idx" },
  },
  {
    collection: "teacherAssignments",
    key: { teacherId: 1, active: 1 },
    options: { name: "assignments_teacher_active_idx" },
  },
  {
    collection: "teacherAssignments",
    key: { sectionId: 1 },
    options: {
      unique: true,
      name: "assignments_one_class_teacher_per_section",
      partialFilterExpression: { active: true, role: "classTeacher" },
    },
  },

  // BR-01: at most ONE active link per (guardian, student) pair (docs/05 §4.6).
  {
    collection: "studentGuardianLinks",
    key: { userId: 1, studentId: 1 },
    options: {
      unique: true,
      name: "guardian_links_active_pair_unique",
      partialFilterExpression: { status: "active" },
    },
  },
  {
    collection: "studentGuardianLinks",
    key: { studentId: 1 },
    options: { name: "guardian_links_student_idx" },
  },
  {
    collection: "studentGuardianLinks",
    key: { userId: 1, status: 1 },
    options: { name: "guardian_links_user_status_idx" },
  },

  // Audit trail (docs/05 §4.20)
  {
    collection: "auditLogs",
    key: { entity: 1, entityId: 1 },
    options: { name: "audit_entity_idx" },
  },
  {
    collection: "auditLogs",
    key: { actorId: 1, createdAt: -1 },
    options: { name: "audit_actor_created_idx" },
  },
  { collection: "auditLogs", key: { action: 1 }, options: { name: "audit_action_idx" } },
];

/** Create every Phase 1 index; safe to run on each boot (idempotent). */
export async function ensureIndexes(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected yet — check /health");

  for (const spec of SPECS) {
    try {
      await db.collection(spec.collection).createIndex(spec.key, spec.options ?? {});
    } catch (err) {
      // Conflicting pre-existing index (e.g. created by Better Auth with a
      // different name) must not block boot — but must be visible.
      logger.warn({ err, collection: spec.collection, key: spec.key }, "index creation skipped");
    }
  }
  logger.debug({ count: SPECS.length }, "phase 1 indexes verified");
}

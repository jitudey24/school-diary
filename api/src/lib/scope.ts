import type { IncomingHttpHeaders } from "node:http";
import mongoose from "mongoose";
import { isRole, type ActorContext } from "../types/actor.js";
import { forbidden } from "./errors.js";

/**
 * ⭐ Scope resolvers (docs/10 §5, docs/03 §3) — the primary BR-01 defense.
 * Every parent read resolves linked student IDs LIVE from the DB per request;
 * IDs are only ever used as query filters, never trusted from the client.
 * Dependencies are injectable for unit tests (docs/08 §11, AC-1A #7).
 */

export type ScopeDependencies = {
  findActiveLinkedStudentIds(userId: string): Promise<string[]>;
  findActiveAssignedSectionIds(teacherId: string): Promise<string[]>;
  findStudentScopeByUser(userId: string): Promise<{ studentId: string; sectionId?: string } | null>;
  findTeacherIdByUser(userId: string): Promise<string | null>;
};

const oid = (id: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(id);

const db = (): mongoose.mongo.Db => {
  const connection = mongoose.connection.db;
  if (!connection) throw new Error("MongoDB is not connected yet — check /health");
  return connection;
};

const defaultScopeDependencies: ScopeDependencies = {
  /** G-1: parent links, `status: "active"` only — revoked links vanish immediately. */
  async findActiveLinkedStudentIds(userId) {
    const ids = await db()
      .collection("studentGuardianLinks")
      .distinct("studentId", { userId: oid(userId), status: "active" });
    return ids.map(String);
  },
  /** Teacher section scope from the assignment source of truth (docs/05 §4.4). */
  async findActiveAssignedSectionIds(teacherId) {
    const ids = await db()
      .collection("teacherAssignments")
      .distinct("sectionId", { teacherId: oid(teacherId), active: true });
    return ids.map(String);
  },
  async findStudentScopeByUser(userId) {
    const doc = await db()
      .collection("students")
      .findOne({ userId: oid(userId) }, { projection: { currentSectionId: 1 } });
    if (!doc) return null;
    return {
      studentId: String(doc._id),
      sectionId: doc.currentSectionId ? String(doc.currentSectionId) : undefined,
    };
  },
  async findTeacherIdByUser(userId) {
    const doc = await db()
      .collection("teachers")
      .findOne({ userId: oid(userId) }, { projection: { _id: 1 } });
    return doc ? String(doc._id) : null;
  },
};

/** Parent scope: distinct student IDs of the actor's active guardian links (per request). */
export async function resolveLinkedStudentIds(
  userId: string,
  deps: ScopeDependencies = defaultScopeDependencies,
): Promise<string[]> {
  return deps.findActiveLinkedStudentIds(userId);
}

/** Teacher scope: distinct section IDs of the actor's active assignments. */
export async function resolveAssignedSectionIds(
  teacherId: string,
  deps: ScopeDependencies = defaultScopeDependencies,
): Promise<string[]> {
  return deps.findActiveAssignedSectionIds(teacherId);
}

/** G-2/G-8: intersect the requested student with the allowed set → else 403 (never 404). */
export function assertLinkedStudent(studentId: string, linkedStudentIds: string[]): void {
  if (!linkedStudentIds.includes(studentId)) throw forbidden();
}

/** Teacher scope intersection: requested section must be assigned → else 403. */
export function assertAssignedSection(sectionId: string, assignedSectionIds: string[]): void {
  if (!assignedSectionIds.includes(sectionId)) throw forbidden();
}

/** Student self-scope: requested ID must be the actor's own student record → else 403. */
export function assertSelfStudent(requestedStudentId: string, ownStudentId?: string): void {
  if (!ownStudentId || requestedStudentId !== ownStudentId) throw forbidden();
}

/**
 * G-4: derive the allowed section set from linked children only —
 * never from a client-provided section ID.
 */
export function sectionsOfStudents(students: ReadonlyArray<{ sectionId?: string }>): string[] {
  const sections = new Set<string>();
  for (const student of students) {
    if (student.sectionId) sections.add(student.sectionId);
  }
  return [...sections];
}

/**
 * Per-request actor hydration (docs/08 §4): role from the Better Auth session
 * (live DB read — role changes apply immediately), plus the actor's own
 * student/teacher record IDs for self/section scoping.
 */
export async function hydrateActor(
  user: { id: string; name: string; email: string; role?: unknown },
  headers: IncomingHttpHeaders,
  deps: ScopeDependencies = defaultScopeDependencies,
): Promise<ActorContext> {
  if (!isRole(user.role)) throw forbidden("This account has no assignable role");

  const actor: ActorContext = {
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    headers,
  };

  if (user.role === "student") {
    const scope = await deps.findStudentScopeByUser(user.id);
    if (scope) {
      actor.studentId = scope.studentId;
      actor.sectionId = scope.sectionId;
    }
  } else if (user.role === "teacher" || user.role === "coordinator") {
    actor.teacherId = (await deps.findTeacherIdByUser(user.id)) ?? undefined;
  }

  return actor;
}

import type { IncomingHttpHeaders } from "node:http";

/** The five application roles (docs/03 §1, BR-02). One role per user (Q-16 pending). */
export const ROLES = ["admin", "teacher", "student", "parent", "coordinator"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/**
 * Authenticated caller, hydrated per request in authGuard (docs/08 §4).
 * - `studentId` resolved for role=student (from `students.userId`)
 * - `teacherId` resolved for role=teacher/coordinator (from `teachers.userId`)
 * - `sectionId` resolved for role=student (own section, for scoped reads)
 * - `headers` are the caller's original request headers — passed to server-side
 *   Better Auth calls (admin plugin) so they run with the caller's session.
 */
export type ActorContext = {
  userId: string;
  role: Role;
  name: string;
  email: string;
  studentId?: string;
  teacherId?: string;
  sectionId?: string;
  headers: IncomingHttpHeaders;
};

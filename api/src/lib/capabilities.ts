import type { Role } from "../types/actor.js";

/**
 * Role → capability map — code mirror of docs/03 §2.2 (Phase 1A subset).
 * ⚠ The frontend copy of this map is COSMETIC only (BR-01); this backend copy
 * is enforced by requireCapability/requireAnyCapability. docs/03 stays the
 * source of truth — extend this map when Phase 1B/2 capabilities land.
 */
export const CAPABILITY_MAP: Record<Role, ReadonlySet<string>> = {
  admin: new Set([
    "users:manage",
    "students:manage",
    "students:read:all",
    "classes:manage",
    "classes:read",
    "teachers:manage",
    "teachers:read",
    "audit:read",
    "dashboard:admin",
  ]),
  teacher: new Set(["students:read:section", "classes:read", "teachers:read", "dashboard:teacher"]),
  student: new Set(["students:read:self", "classes:read", "dashboard:student"]),
  parent: new Set(["students:read:linked", "classes:read", "dashboard:parent"]),
  coordinator: new Set([
    "students:read:roster",
    "classes:read",
    "teachers:read",
    "dashboard:coordinator",
  ]),
};

export function hasCapability(role: Role, capability: string): boolean {
  return CAPABILITY_MAP[role].has(capability);
}

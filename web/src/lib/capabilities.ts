/**
 * COSMETIC role → capability map — frontend mirror of the backend map
 * (api/src/lib/capabilities.ts, source of truth: docs/03 §2.2).
 *
 * ⚠ BR-01: this map ONLY controls what is rendered. The API independently
 * enforces every check; never treat a hidden button as security.
 */
export const CAPABILITY_MAP: Record<string, ReadonlySet<string>> = {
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

export function hasCapability(role: string | undefined | null, capability: string): boolean {
  if (!role) return false;
  return CAPABILITY_MAP[role]?.has(capability) ?? false;
}

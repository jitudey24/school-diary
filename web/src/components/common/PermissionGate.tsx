import type { ReactNode } from "react";
import { hasCapability } from "@/lib/capabilities";

/**
 * Renders children only when the role has the capability (docs/07 §3.1).
 *
 * ⚠ COSMETIC ONLY (BR-01) — hiding UI is not authorization; the API
 * independently rejects anything out of scope with 403.
 */
export function PermissionGate({
  capability,
  role,
  children,
}: {
  capability: string;
  role: string | undefined;
  children: ReactNode;
}) {
  if (!hasCapability(role, capability)) return null;
  return <>{children}</>;
}

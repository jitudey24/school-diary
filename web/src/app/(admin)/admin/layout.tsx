import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { AppShell } from "@/components/layout/AppShell";

/** Admin workspace shell — server-verified role gate (docs/07 §2). */
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await requireRole("admin");
  return <AppShell me={me}>{children}</AppShell>;
}

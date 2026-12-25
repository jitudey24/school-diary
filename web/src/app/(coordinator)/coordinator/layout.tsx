import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { AppShell } from "@/components/layout/AppShell";

export const instant = false;

export default async function CoordinatorLayout({ children }: { children: ReactNode }) {
  const me = await requireRole("coordinator");
  return <AppShell me={me}>{children}</AppShell>;
}

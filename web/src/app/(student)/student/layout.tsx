import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { AppShell } from "@/components/layout/AppShell";

export const instant = false;

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const me = await requireRole("student");
  return <AppShell me={me}>{children}</AppShell>;
}

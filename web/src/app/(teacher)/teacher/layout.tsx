import type { ReactNode } from "react";
import { requireRole } from "@/lib/session";
import { AppShell } from "@/components/layout/AppShell";

export const instant = false;

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const me = await requireRole("teacher");
  return <AppShell me={me}>{children}</AppShell>;
}

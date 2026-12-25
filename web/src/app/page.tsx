import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, fetchMe } from "@/lib/api";
import { ROLE_HOME, type Role } from "@/lib/types";

/** Request-time session read → blocking route (docs/07 §1.4 role redirect). */
export const instant = false;

/**
 * `/` → role home dashboard (docs/07 §2 "redirect by role").
 * 401 / no session → /login; API outage → error boundary (never a
 * redirect loop with /login).
 */
export default async function Home() {
  const cookie = (await headers()).get("cookie");

  let role: string | null = null;
  try {
    const me = await fetchMe(cookie);
    role = me.role;
  } catch (error) {
    if (error instanceof ApiError && error.status !== 401) throw error;
    role = null;
  }

  if (!role) redirect("/login");
  redirect(ROLE_HOME[role as Role] ?? "/login");
}

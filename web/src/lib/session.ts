import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, fetchMe } from "@/lib/api";
import { ROLE_HOME, type MeDTO, type Role } from "@/lib/types";

/**
 * Server-side role gate for role-scoped layouts (docs/07 §1.4).
 * Fetches `GET /me` with the browser's cookie — the ONLY way a layout
 * learns the role (the proxy cookie check is deliberately forge-proof
 * here because this runs on the server with a live API call).
 *
 * - 401 → /login (no valid session).
 * - Any OTHER failure (API down, 5xx) → rethrown to the error boundary;
 *   redirecting would risk a /login ⇄ / bounce loop while the API is down.
 */
export async function requireRole(role: Role): Promise<MeDTO> {
  const cookie = (await headers()).get("cookie");

  let me: MeDTO;
  try {
    me = await fetchMe(cookie);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  }

  if (me.role !== role) redirect(ROLE_HOME[me.role as Role] ?? "/login");
  return me;
}

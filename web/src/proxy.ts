import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic auth redirect for protected routes only (docs/07 §1.4).
 * Cookie presence is a fast-path, not proof of a valid session.
 * Server layouts still verify the session and role through GET /api/v1/me;
 * the API remains authoritative for every data-access decision.
 *
 * Do not redirect /login based on cookie presence. An expired or forged
 * cookie may still be present, and sending /login → / → /login would create
 * a redirect loop. The login page must remain reachable so the user can
 * sign in again and replace a stale session.
 */
const SESSION_COOKIE = "better-auth.session_token";
const PROTECTED_PREFIXES = ["/admin", "/teacher", "/student", "/parent", "/coordinator"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  const needsAuth = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (needsAuth && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/teacher/:path*",
    "/student/:path*",
    "/parent/:path*",
    "/coordinator/:path*",
  ],
};

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic auth redirects (docs/07 §1.4 — "redirect ≠ security").
 * Presence of the session cookie only decides where the browser GOES;
 * every role/data decision happens server-side in layouts (GET /me) and
 * in the API (401/403). A forged cookie lands on a page that immediately
 * bounces back to /login — never on protected DATA.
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

  if (pathname === "/login" && hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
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
    "/login",
  ],
};

import { createAuthClient } from "better-auth/react";

/**
 * Better Auth browser client (docs/07 §5) — talks to the Express API's
 * `/api/auth/*` endpoints. Cookies are same-site (localhost:3000 → :4000),
 * so the session cookie flows with `credentials: "include"`.
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
});

/** Role as reported by the auth session (admin plugin augments `user`). */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role?: string;
  image?: string | null;
};

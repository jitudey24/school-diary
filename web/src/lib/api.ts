/**
 * The ONE typed API client (docs/07 §4.1) — no raw fetch anywhere else.
 *
 * - Always `credentials: "include"` (session cookie).
 * - Parses the `{ data }` / `{ data, meta }` / `{ error: { code, message, details } }`
 *   envelopes of docs/06 §1 and throws `ApiError`.
 * - 401 → redirect `/login`; 403 is thrown (never silently swallowed — the UI
 *   renders it as ForbiddenState). Frontend checks are COSMETIC only (BR-01).
 * - Server Components pass the incoming `cookie` header so the API sees the
 *   browser's session; `cache: "no-store"` keeps scoped data fresh per request.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field errors keyed by `path` for react-hook-form mapping (docs/07 §4.3). */
  fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const out: Record<string, string> = {};
    for (const issue of this.details as Array<{ path?: string; message?: string }>) {
      if (issue.path && issue.message) out[issue.path] ??= issue.message;
    }
    return out;
  }
}

export type ListMeta = { page: number; limit: number; total: number };
export type Envelope<T> = { data: T; meta?: ListMeta };

export type ApiOptions = {
  /** Cookie header forwarded from a Server Component (docs/07 §4.2). */
  cookie?: string | null;
  params?: Record<string, string | number | boolean | null | undefined>;
  /** Server-side signal support for fast dev navigations. */
  signal?: AbortSignal;
};

/**
 * Client-side convenience only: bounce the browser to /login on 401.
 * Server Components deliberately do NOT redirect here — a `redirect()`
 * thrown inside a caller's try/catch would be swallowed; they inspect the
 * thrown ApiError themselves (see lib/session.ts / app/page.tsx).
 */
async function leaveAfter401(): Promise<never> {
  window.location.href = "/login";
  // Keep the promise pending so callers stop processing.
  return await new Promise<never>(() => {});
}

async function buildRequest(
  method: string,
  path: string,
  body?: unknown,
  opts: ApiOptions = {},
): Promise<{ url: URL; headers: Record<string, string> }> {
  const url = new URL(`/api/v1${path}`, API_URL);
  for (const [key, value] of Object.entries(opts.params ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (opts.cookie) headers.cookie = opts.cookie;
  return { url, headers };
}

/**
 * Raw Response passthrough for NON-JSON payloads (CSV export) — still the
 * single network entry point (docs/07 §4.1). Used only by the Next route
 * handler that streams the export to the browser.
 */
export async function apiRaw(
  path: string,
  params?: ApiOptions["params"],
  opts: ApiOptions = {},
): Promise<Response> {
  const { url, headers } = await buildRequest("GET", path, undefined, { ...opts, params });
  return fetch(url, { method: "GET", headers, credentials: "include", cache: "no-store" });
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  opts: ApiOptions = {},
): Promise<Envelope<T>> {
  const { url, headers } = await buildRequest(method, path, body, opts);

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "include",
    cache: "no-store",
    signal: opts.signal,
  });

  if (res.status === 204) return { data: undefined as T };

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON error body */
  }

  if (!res.ok) {
    const err = (
      payload as { error?: { code?: string; message?: string; details?: unknown } } | null
    )?.error;
    if (res.status === 401 && typeof window !== "undefined") await leaveAfter401();
    throw new ApiError(
      res.status,
      err?.code ?? "UNKNOWN",
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
    );
  }

  return payload as Envelope<T>;
}

export const apiGet = <T>(path: string, params?: ApiOptions["params"], opts?: ApiOptions) =>
  request<T>("GET", path, undefined, { ...opts, params });

export const apiPost = <T>(path: string, body?: unknown, opts?: ApiOptions) =>
  request<T>("POST", path, body, opts);

export const apiPatch = <T>(path: string, body?: unknown, opts?: ApiOptions) =>
  request<T>("PATCH", path, body, opts);

export const apiDelete = <T>(path: string, opts?: ApiOptions) =>
  request<T>("DELETE", path, undefined, opts);

/** Fetch the caller's own profile (`GET /me`) — used by layouts for role routing. */
export const fetchMe = async (cookie?: string | null) =>
  (await apiGet<import("./types").MeDTO>("/me", undefined, { cookie })).data;

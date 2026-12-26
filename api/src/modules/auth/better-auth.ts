import type { Db } from "mongodb";
import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins/admin";
import { createAccessControl } from "better-auth/plugins/access";
import { toNodeHandler } from "better-auth/node";
import { allowedOrigins, betterAuthUrl, env } from "../../config/env.js";
import { isDbUp } from "../../db/connection.js";
import {
  badRequest,
  conflict,
  ApiError,
  forbidden,
  unauthenticated,
  serviceUnavailable,
  validationFailed,
} from "../../lib/errors.js";
import { ERROR_CODES } from "../../config/constants.js";
import { PASSWORD_POLICY } from "./password.policy.js";

/**
 * Lazy Db proxy: mongoose connects AFTER app assembly (non-blocking boot,
 * docs/08 §11), so the adapter must resolve the live Db per operation.
 */
const dbProxy = new Proxy({} as Db, {
  get(_target, prop) {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB is not connected yet — check /health");
    const value = Reflect.get(db as object, prop, db);
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown).bind(db)
      : value;
  },
});

/**
 * Admin-plugin access control: mirror of its built-in `defaultStatements`,
 * but with a CUSTOM roles map so that (a) only `admin` passes the plugin's
 * permission checks and (b) only the five application roles can ever be
 * assigned (setRole/createUser validate against these keys — privilege
 * escalation defense). Non-admin roles get an empty permission set.
 */
const adminAc = createAccessControl({
  user: [
    "create",
    "list",
    "set-role",
    "ban",
    "impersonate",
    "impersonate-admins",
    "delete",
    "set-password",
    "set-email",
    "set-phone",
    "get",
    "update",
  ],
  session: ["list", "revoke", "delete"],
} as const);

const fullPermissions = {
  user: [
    "create",
    "list",
    "set-role",
    "ban",
    "impersonate",
    "impersonate-admins",
    "delete",
    "set-password",
    "set-email",
    "set-phone",
    "get",
    "update",
  ],
  session: ["list", "revoke", "delete"],
} as const;

const adminRole = adminAc.newRole(fullPermissions);
const restrictedRole = adminAc.newRole({ user: [], session: [] });

/**
 * Better Auth instance (docs/10 §4, docs/08 §8).
 * - Mongo adapter with `usePlural` → collections `users/sessions/accounts/verifications`
 *   (docs/05 §3); `transaction: false` because standalone MongoDB has no transactions.
 * - Public email/password registration is enabled for the default `student` role only.
 *   The admin plugin's defaultRole is `student`; privileged roles remain admin-provisioned.
 * - Admin plugin: role on the `users` doc; only role `admin` passes its internal
 *   permission checks (default AC roles admin/user — other app roles get no rights).
 * - Rate limit: 5 sign-in attempts / 15 min (docs/06 §2); disabled under NODE_ENV=test
 *   so the security suite is not throttled by shared-IP keys (verified manually, docs/12 §6.6).
 */
const buildAuth = () =>
  betterAuth({
    appName: "School Diary",
    baseURL: betterAuthUrl,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: allowedOrigins,
    database: mongodbAdapter(dbProxy, { transaction: false, usePlural: true }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: false,
      minPasswordLength: PASSWORD_POLICY.min,
      maxPasswordLength: PASSWORD_POLICY.max,
    },
    // Ignore any role supplied by a modified public signup request.
    databaseHooks: {
      user: {
        create: {
          before: async (user, context) => {
            // Preserve privileged roles only for authenticated Admin provisioning.
            if (context?.context.session?.user.role === "admin") return { data: user };
            return { data: { ...user, role: "student" } as typeof user };
          },
        },
      },
    },
    plugins: [
      admin({
        // `roles` = valid role VALUES (setRole/createUser validate against these
        // keys) AND the plugin's permission map; `adminRoles` = who may call
        // admin endpoints (docs/03 §2.2 → only admin).
        roles: {
          admin: adminRole,
          teacher: restrictedRole,
          student: restrictedRole,
          parent: restrictedRole,
          coordinator: restrictedRole,
        },
        defaultRole: "student",
        adminRoles: ["admin"],
        bannedUserMessage: "This account has been deactivated. Contact the school administrator.",
      }),
    ],
    rateLimit: {
      enabled: env.NODE_ENV !== "test",
      customRules: {
        "/sign-in/email": { window: 900, max: env.AUTH_RATE_LIMIT_MAX },
        "/forgot-password": { window: 900, max: env.AUTH_RATE_LIMIT_MAX },
      },
    },
  });

type AuthInstance = ReturnType<typeof buildAuth>;

let instance: AuthInstance | null = null;
let handlerCache: { instance: AuthInstance; handler: ReturnType<typeof toNodeHandler> } | null =
  null;

/**
 * Lazy, self-healing accessor for the Better Auth instance.
 *
 * `betterAuth()` runs its `init()` EAGERLY at construction (adapter index
 * creation touches the DB), and better-auth caches the outcome on the
 * instance. Because mongoose connects AFTER app assembly (docs/08 §11
 * non-blocking boot), a construction attempted before the DB is up would
 * cache a rejected init and poison every later auth request — so:
 *
 *  1. never construct while `isDbUp()` is false (boot window → 503), and
 *  2. if `init()` rejects anyway, drop the instance so the next call
 *     rebuilds it instead of rethrowing the cached failure forever.
 */
export async function getAuth(): Promise<AuthInstance> {
  if (!isDbUp()) throw serviceUnavailable("Database is not ready yet — retry shortly");
  if (!instance) instance = buildAuth();
  try {
    await instance.$context;
  } catch {
    instance = null;
    handlerCache = null;
    throw serviceUnavailable("Authentication service failed to initialize");
  }
  return instance;
}

/** Express mount for Better Auth routes: `app.use("/api/auth", authHandler)`. */
export const authHandler: RequestHandler = async (req, res, next) => {
  try {
    const auth = await getAuth();
    if (!handlerCache || handlerCache.instance !== auth) {
      handlerCache = { instance: auth, handler: toNodeHandler(auth) };
    }
    await handlerCache.handler(req, res);
  } catch (err) {
    next(err);
  }
};

/** Shape of a duck-typed Better Auth / better-call APIError. */
type BetterAuthApiError = {
  status?: number;
  statusCode?: number;
  body?: { code?: string; message?: string };
  message?: string;
};

/**
 * Translate a Better Auth server-API error into the unified ApiError envelope
 * (docs/06 §1). Duplicate email is a CONFLICT (docs/06 §3 example).
 */
export function mapBetterAuthError(err: unknown): never {
  const e = err as BetterAuthApiError;
  const code = e?.body?.code ?? "";
  const message = e?.body?.message ?? e?.message ?? "Authentication request failed";

  if (code.includes("ALREADY_EXISTS")) throw conflict("Email already exists");

  switch (e?.status ?? e?.statusCode) {
    case 400:
      throw badRequest(message);
    case 401:
      throw unauthenticated(message);
    case 403:
      throw forbidden(message);
    case 409:
      throw conflict(message);
    case 422:
      throw validationFailed(message);
    case 429:
      throw new ApiError(429, ERROR_CODES.RATE_LIMITED, message);
    default:
      throw err;
  }
}

/** True for MongoDB duplicate-key errors (unique index → 409). */
export function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  );
}

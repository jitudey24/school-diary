import { existsSync } from "node:fs";
import { z } from "zod";

/**
 * Zod-validated environment (fail fast at boot).
 * ESM note: this module is imported first by index.ts — keep side effects here.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017/school_diary"),
  /** Used automatically when NODE_ENV=test (docs/08 §11). */
  MONGODB_URI_TEST: z.string().min(1).default("mongodb://localhost:27017/school_diary_test"),
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:3001"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  /** Better Auth sign-in attempts per window (docs/06 §2: 5 / 15 min). */
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  /** Required, min 32 chars (docs/08 §10) — never commit a real .env. */
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().optional(),
  SCHOOL_TIMEZONE: z.string().default("Asia/Kolkata"),
});

// Load .env from the api workspace if present (real .env is git-ignored).
// Values already set in process.env win (Node env-file semantics) — tests rely on this.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  for (const [key, errors] of Object.entries(parsed.error.flatten().fieldErrors)) {
    console.error(`   ${key}: ${errors?.join(", ")}`);
  }
  console.error(
    "   → Copy api/.env.example to api/.env and set BETTER_AUTH_SECRET (openssl rand -hex 32)",
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;

/** MongoDB URI for the current environment (test DB when NODE_ENV=test). */
export const mongoUri = env.NODE_ENV === "test" ? env.MONGODB_URI_TEST : env.MONGODB_URI;

/** Better Auth base URL (docs/06 §2 — mounted at /api/auth). */
export const betterAuthUrl = env.BETTER_AUTH_URL ?? `http://localhost:${env.API_PORT}`;

/** Allowed browser origins (CORS allowlist + Better Auth trustedOrigins). */
export const allowedOrigins = env.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

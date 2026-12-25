import { defineConfig } from "vitest/config";

/**
 * Vitest harness (docs/08 §11, docs/12, AC-1A #7/#8).
 * - NODE_ENV=test is set by vitest before any import → env.ts picks
 *   MONGODB_URI_TEST and better-auth disables rate limiting.
 * - `fileParallelism: false` because suites share one test database;
 *   each suite resets collections in beforeAll.
 * - ESM: config and tests are plain ESM (`import`), no globals needed.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});

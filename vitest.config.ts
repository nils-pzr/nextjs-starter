import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Vitest configuration.
 *
 * Two named projects so the package.json scripts work:
 *   - `vitest run --project unit`        — pure, fast, no IO/network/DB.
 *   - `vitest run --project integration` — hits a real Postgres (DATABASE_URL).
 *
 * The `@/*` path alias is resolved manually (no `vite-tsconfig-paths` dep) to
 * mirror tsconfig's `"@/*" -> "./src/*"`. `@vitejs/plugin-react` is included so
 * any `.tsx` pulled into a test transforms correctly.
 */
const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": srcDir,
      // `server-only`/`client-only` are build-time boundary markers whose
      // runtime entry throws under plain Node. Alias them to empty stubs so
      // server modules (e.g. `@/db`) can be imported in tests.
      "server-only": fileURLToPath(
        new URL("./test/stubs/empty.ts", import.meta.url),
      ),
      "client-only": fileURLToPath(
        new URL("./test/stubs/empty.ts", import.meta.url),
      ),
    },
  },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          setupFiles: ["./test/setup.ts"],
          include: ["src/**/*.test.ts", "test/unit/**/*.test.ts"],
          exclude: ["test/integration/**", "node_modules/**", "e2e/**"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          setupFiles: ["./test/setup.ts"],
          include: ["test/integration/**/*.test.ts"],
          // Integration suites manage their own DB lifecycle; run serially so
          // truncation between suites can't race a concurrent worker.
          fileParallelism: false,
        },
      },
    ],
  },
});

import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "@/env";

import * as schema from "./schema";

/**
 * postgres.js connection singleton.
 *
 * In development, Next.js HMR re-evaluates modules on every edit, which would
 * otherwise leak a new connection pool each time. We stash the client on
 * `globalThis` so it survives reloads. In production a fresh module graph is
 * created once, so the global cache is skipped.
 *
 * `prepare: false` is required when connecting through a transaction-mode
 * pooler (e.g. PgBouncer / Neon's pooled endpoint), which doesn't support
 * prepared statements. Otherwise we let postgres.js use its default.
 */
const globalForDb = globalThis as unknown as {
  client?: ReturnType<typeof postgres>;
};

const client =
  globalForDb.client ??
  postgres(env.DATABASE_URL, {
    max: 10,
    prepare: env.DATABASE_POOLER === "transaction" ? false : undefined,
  });

if (env.NODE_ENV !== "production") {
  globalForDb.client = client;
}

export const db = drizzle(client, { schema });

export { schema };

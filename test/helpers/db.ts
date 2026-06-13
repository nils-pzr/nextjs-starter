import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@/db/schema";

/**
 * Integration-test Postgres helper.
 *
 * Connects to the database named by `DATABASE_URL` (the CI `integration` job
 * points this at a throwaway `postgres:18` service). Tests that use this helper
 * are gated behind {@link hasTestDatabase} and skip cleanly when no DB is
 * configured, so `pnpm test:integration` is a no-op without a database rather
 * than a hard failure.
 *
 * This deliberately builds its OWN client instead of importing the app's
 * `@/db` singleton: that module is `server-only` and caches a pool on
 * `globalThis`, which we don't want to share with — or leak from — tests.
 */

/** True when a database URL is configured and integration tests may run. */
export const hasTestDatabase = Boolean(process.env.DATABASE_URL);

/** Connection string for the test database (empty when unset). */
export const testDatabaseUrl = process.env.DATABASE_URL ?? "";

let client: ReturnType<typeof postgres> | undefined;
let database: ReturnType<typeof drizzle<typeof schema>> | undefined;

/**
 * Lazily create (and memoise) the drizzle client for the test database. Throws
 * if called without a configured `DATABASE_URL` — callers must guard with
 * {@link hasTestDatabase} first.
 */
export function getTestDb() {
  if (!hasTestDatabase) {
    throw new Error(
      "DATABASE_URL is not set — guard integration tests with `hasTestDatabase`.",
    );
  }

  if (!database) {
    client = postgres(testDatabaseUrl, { max: 1, onnotice: () => {} });
    database = drizzle(client, { schema });
  }

  return database;
}

/**
 * Truncate the application tables in FK-safe order (CASCADE handles dependents).
 * Call in `beforeEach`/`afterAll` to keep suites isolated. No-op without a DB.
 */
export async function truncateAll(): Promise<void> {
  if (!hasTestDatabase || !client) {
    return;
  }

  await client`
    TRUNCATE TABLE
      "processed_webhook_events",
      "subscriptions",
      "session",
      "account",
      "verification",
      "user"
    RESTART IDENTITY CASCADE
  `;
}

/** Close the test connection. Call in a global `afterAll`. */
export async function closeTestDb(): Promise<void> {
  if (client) {
    await client.end({ timeout: 5 });
    client = undefined;
    database = undefined;
  }
}

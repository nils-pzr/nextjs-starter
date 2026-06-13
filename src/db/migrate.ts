import "dotenv/config";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/**
 * Standalone migration runner — invoked via `pnpm db:migrate` (tsx), NOT through
 * the Next.js runtime. It reads `process.env` directly (loaded by dotenv) rather
 * than importing `@/env`, since the t3-env validator pulls in the full server
 * env schema (Stripe, auth, …) which is irrelevant to running migrations.
 *
 * Migrations run against the DIRECT (unpooled) connection: a transaction pooler
 * can't hold the advisory locks / session state that DDL migrations need.
 */
// Use || (not ??) so an empty DATABASE_URL_UNPOOLED in .env falls back correctly.
const connectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "✗ DATABASE_URL (or DATABASE_URL_UNPOOLED) must be set to run migrations.",
  );
  process.exit(1);
}

async function main() {
  // A dedicated single connection for the migration; closed before exit.
  const migrationClient = postgres(connectionString!, { max: 1 });
  const db = drizzle(migrationClient);

  try {
    console.log("⏳ Running migrations…");
    const start = Date.now();
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log(`✓ Migrations complete in ${Date.now() - start}ms`);
  } finally {
    await migrationClient.end();
  }
}

main().catch((error) => {
  console.error("✗ Migration failed:");
  console.error(error);
  process.exit(1);
});

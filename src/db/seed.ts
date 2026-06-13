import "dotenv/config";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/**
 * Idempotent dev seed — invoked via `pnpm db:seed` (tsx). Like the migrator, it
 * reads `process.env` directly instead of importing `@/env`.
 *
 * Production is guarded: seeding refuses to run unless `ALLOW_SEED=true` is set
 * explicitly, so we never accidentally inject demo data into a real database.
 *
 * Note: billing plans (free/pro/enterprise) are defined in code by the billing
 * domain, NOT seeded here. This only inserts a demo user.
 */
const connectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "✗ DATABASE_URL (or DATABASE_URL_UNPOOLED) must be set to seed.",
  );
  process.exit(1);
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.ALLOW_SEED !== "true"
) {
  console.error(
    "✗ Refusing to seed in production. Set ALLOW_SEED=true to override.",
  );
  process.exit(1);
}

async function main() {
  const client = postgres(connectionString!, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    console.log("⏳ Seeding database…");

    const [demoUser] = await db
      .insert(schema.user)
      .values({
        id: "demo-user-0001",
        name: "Demo User",
        email: "demo@example.com",
        emailVerified: true,
      })
      .onConflictDoNothing()
      .returning();

    if (demoUser) {
      console.log(`✓ Inserted demo user: ${demoUser.email}`);
    } else {
      console.log("✓ Demo user already present — nothing to do.");
    }

    console.log("✓ Seed complete.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("✗ Seed failed:");
  console.error(error);
  process.exit(1);
});

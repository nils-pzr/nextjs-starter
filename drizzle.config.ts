import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// Migrations run against the DIRECT (unpooled) connection. On serverless
// Postgres set DATABASE_URL_UNPOOLED; locally it falls back to DATABASE_URL.
// Use || (not ??) so an empty DATABASE_URL_UNPOOLED in .env falls back correctly.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!url) {
  throw new Error("DATABASE_URL (or DATABASE_URL_UNPOOLED) must be set");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url },
  // Map camelCase TS keys → snake_case columns automatically.
  casing: "snake_case",
  verbose: true,
  strict: true,
});

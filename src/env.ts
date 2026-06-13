import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

/**
 * Type-safe environment variables.
 *
 * - `server`  : never shipped to the browser. Accessing one of these in client
 *               code throws at runtime — the server/client boundary guard.
 * - `client`  : must be prefixed with `NEXT_PUBLIC_` and listed in
 *               `experimental__runtimeEnv` so Next.js can inline them.
 *
 * Validation runs on import (in `next.config.ts`) and fails the build on missing
 * or malformed values. The Docker build stage sets `SKIP_ENV_VALIDATION=1`.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    // ── Database ───────────────────────────────────────────────────────────
    DATABASE_URL: z.url(),
    /** Direct (unpooled) connection for migrations/seed on serverless Postgres. */
    DATABASE_URL_UNPOOLED: z.url().optional(),
    /** Set to "transaction" when connecting through PgBouncer / a txn pooler. */
    DATABASE_POOLER: z.enum(["transaction"]).optional(),

    // ── Auth (Better Auth) ─────────────────────────────────────────────────
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),

    // ── OAuth (optional — providers enabled only when both id+secret set) ──
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),

    // ── Stripe ─────────────────────────────────────────────────────────────
    STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
    STRIPE_PRICE_PRO_MONTHLY: z.string().startsWith("price_").optional(),
    STRIPE_PRICE_PRO_ANNUAL: z.string().startsWith("price_").optional(),
    STRIPE_PRICE_ENTERPRISE_MONTHLY: z.string().startsWith("price_").optional(),
    STRIPE_PRICE_ENTERPRISE_ANNUAL: z.string().startsWith("price_").optional(),

    // ── Email (Resend) ─────────────────────────────────────────────────────
    /** Optional in dev (emails log to console); REQUIRED in production. */
    RESEND_API_KEY: z.string().startsWith("re_").optional(),
    EMAIL_FROM: z.string().min(1).default("Acme <onboarding@resend.dev>"),
    EMAIL_REPLY_TO: z.email().optional(),

    // ── Rate limiting (optional — in-memory limiter used when unset) ───────
    UPSTASH_REDIS_REST_URL: z.url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

    // ── Observability (optional) ───────────────────────────────────────────
    SENTRY_DSN: z.string().optional(),
  },

  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_").optional(),
  },

  /**
   * Client vars must be destructured manually — Next.js only inlines statically
   * referenced `process.env.NEXT_PUBLIC_*`.
   */
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  },

  // Treat empty strings in .env as "unset" so optional vars fall back correctly.
  emptyStringAsUndefined: true,
  // Skip during the Docker build stage (real env injected at runtime).
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});

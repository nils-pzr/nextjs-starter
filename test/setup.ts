import { afterEach, vi } from "vitest";

/**
 * Global test setup, applied to every project (unit + integration).
 *
 * - Provides dummy, format-valid env vars so any module that imports `@/env`
 *   (directly or transitively, e.g. `@/lib/billing/plans`) loads without the
 *   real environment. Integration tests override `DATABASE_URL` via the real
 *   process env when present (see `test/helpers/db.ts`); we only fill a value
 *   here when one isn't already set.
 * - Resets all mocks after each test so `vi.mock`/`vi.fn` state never leaks
 *   between cases.
 */

const DUMMY_ENV: Record<string, string> = {
  NODE_ENV: "test",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://app:app@localhost:5432/app",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0123456789",
  BETTER_AUTH_URL: "http://localhost:3000",
  STRIPE_SECRET_KEY: "sk_test_dummy",
  STRIPE_WEBHOOK_SECRET: "whsec_dummy",
  STRIPE_PRICE_PRO_MONTHLY: "price_pro_monthly",
  STRIPE_PRICE_PRO_ANNUAL: "price_pro_annual",
  STRIPE_PRICE_ENTERPRISE_MONTHLY: "price_enterprise_monthly",
  STRIPE_PRICE_ENTERPRISE_ANNUAL: "price_enterprise_annual",
  EMAIL_FROM: "Acme <onboarding@resend.dev>",
};

for (const [key, value] of Object.entries(DUMMY_ENV)) {
  process.env[key] ??= value;
}

afterEach(() => {
  vi.restoreAllMocks();
});

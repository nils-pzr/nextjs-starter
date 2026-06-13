import { env } from "@/env";

/**
 * Next.js instrumentation hook. `register()` runs once per server process,
 * before the app handles requests, in both the Node.js and Edge runtimes.
 *
 * Observability wiring:
 * --------------------
 * Sentry is optional and `@sentry/nextjs` is NOT a dependency of this starter.
 * When you adopt it:
 *   1. `pnpm add @sentry/nextjs`
 *   2. Add `sentry.client.config.ts` / `sentry.server.config.ts` (or init below)
 *   3. Replace the warning branch with the real init, e.g.:
 *
 *        const Sentry = await import("@sentry/nextjs");
 *        Sentry.init({ dsn: env.SENTRY_DSN, tracesSampleRate: 0.1 });
 *
 *      and forward errors from `onRequestError` (see Next.js docs).
 *
 * Until then, if a DSN is configured we emit a single, non-fatal notice so the
 * misconfiguration is visible without crashing boot.
 */
export async function register(): Promise<void> {
  if (!env.SENTRY_DSN) {
    return;
  }

  // `@sentry/nextjs` is intentionally not installed. Surface the gap loudly but
  // never throw — a missing optional observability SDK must not break the app.
  console.warn(
    "observability: Sentry DSN set but @sentry/nextjs not installed. " +
      "Install it and wire register()/onRequestError to enable error tracking.",
  );
}

/**
 * Optional: Next.js calls `onRequestError` for uncaught server errors. Once
 * Sentry (or another tracker) is installed, forward `err` here, e.g.:
 *
 *   export async function onRequestError(err, request, context) {
 *     const Sentry = await import("@sentry/nextjs");
 *     Sentry.captureRequestError(err, request, context);
 *   }
 */

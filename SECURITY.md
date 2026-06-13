# Security Audit Checklist

A recurring, prioritised security review for this Next.js 16 + Better Auth +
Stripe + Drizzle SaaS starter. Run it before every release and on a fixed
cadence (at minimum monthly, and after any dependency bump touching auth,
billing, or the database).

**How to use:** walk each item, confirm the control is in place (link the file /
line), and record the date + reviewer at the bottom. P0 items are release
blockers — do not ship with any P0 unverified or failing.

Severity:

- **P0 — Critical.** Exploitable account takeover, payment fraud, secret
  leakage, or data exposure. Blocks release.
- **P1 — High.** Hardening that meaningfully raises attacker cost; fix promptly.
- **P2 — Medium.** Defence-in-depth and hygiene; schedule and track.

---

## P0 — Critical (release blockers)

### Stripe webhook integrity

- [ ] The webhook route (`src/app/api/webhooks/stripe/...`) reads the **raw**
      body via `await req.text()` and verifies the signature with
      `stripe.webhooks.constructEventAsync(body, sig, env.STRIPE_WEBHOOK_SECRET)`.
      Reject (400) on any verification failure. **Never** parse the body before
      verifying.
- [ ] The route declares `export const runtime = "nodejs"` (Edge cannot read the
      raw body the way signature verification needs).
- [ ] **Idempotency:** every event id is checked against
      `processed_webhook_events` and inserted in the same transaction as the
      state change. Replays and out-of-order deliveries are no-ops.
- [ ] Stripe is treated as the **source of truth**; the DB `subscriptions` row is
      a cache reconciled from webhook payloads, never trusted client input.

### Secrets & the server/client boundary

- [ ] All secrets are accessed through `@/env`. The `server` block in
      `src/env.ts` is never imported into client components; only
      `NEXT_PUBLIC_*` keys cross the boundary.
- [ ] No secret (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
      `BETTER_AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, Upstash token) is
      logged, returned in a response, or embedded in client JS. Verify with a
      bundle grep for `sk_`, `whsec_`, `re_`.
- [ ] Server-only modules (`db`, auth server, Stripe server, email, ratelimit,
      logger) begin with `import "server-only"`.
- [ ] `.env*` files are git-ignored; CI secrets are scoped per environment.

### Authentication & session

- [ ] Passwords are hashed with Better Auth's default **scrypt** (memory-hard).
      No plaintext, no fast hashes (MD5/SHA), no custom crypto.
- [ ] Session cookies are `HttpOnly`, `Secure` (prod), `SameSite=Lax`. Route
      protection in `src/proxy.ts` uses `getSessionCookie` for a presence check
      only — **full authorization is re-checked server-side** on every protected
      action/loader, never on the cookie's mere presence.
- [ ] Email verification is enforced before privileged actions; password-reset
      and magic-link tokens are single-use and time-limited (Better Auth
      defaults verified, not overridden weaker).

### Injection & data access

- [ ] All DB access goes through Drizzle's query builder / parameterised
      `sql` tagged templates. **No** `sql.raw` / string concatenation with user
      input. Grep the codebase for `sql.raw(` and justify any hit.
- [ ] Every authenticated query is scoped to the current `userId` (single-user
      model: a user can only read/write their own `subscriptions` row and
      Stripe customer).

---

## P1 — High

### Input validation

- [ ] Every Server Action validates input with `withValidation(schema, action)`
      and every Route Handler body with `parseJson(req, schema)`
      (`src/lib/validation`). Untrusted input is never trusted by shape.
- [ ] Zod schemas are strict where appropriate (`.strict()` on object bodies
      that should reject unknown keys, e.g. billing requests).
- [ ] Server-side authorization is enforced **after** validation — validation is
      not authorization.

### Rate limiting (two layers)

- [ ] Auth surfaces (login, signup, password reset, magic-link) are protected by
      **Better Auth's built-in rate limiter** with tightened `customRules` on the
      sensitive routes — see `rateLimit` in `src/lib/auth/auth.ts`. Storage is
      in-memory by default (fine for a single instance); configure a secondary
      storage adapter for multi-instance prod.
- [ ] Billing mutations (checkout, portal) call `limiters.billing.limit(userId)`
      (`src/lib/ratelimit.ts`) before doing any Stripe work. `limiters.api` /
      `limiters.auth` are available to front any custom route handler you add.
- [ ] Production runs with **Upstash** configured (distributed) so the app-level
      limiters coordinate across instances. The in-memory fallback is dev-only;
      a loud warning fires at boot if Upstash is missing in production.
- [ ] The webhook endpoint is protected at the edge/proxy or platform level
      against floods (signature check already rejects forgeries cheaply).

### Security headers & CSP

- [ ] `src/proxy.ts` applies `securityHeaders(nonce)` on responses: a
      **nonce-based** CSP (`src/lib/security/csp.ts`) with no broad
      `'unsafe-inline'` for scripts, allowlisting only Stripe
      (`js.stripe.com`, `checkout.stripe.com`, `api.stripe.com`). The proxy
      sets the nonce on the request `Content-Security-Policy` header too, which
      is how Next.js stamps it onto its inline scripts.
- [ ] **CSP ships REPORT-ONLY by default** (`Content-Security-Policy-Report-Only`).
      A nonce + `strict-dynamic` CSP can't be _enforced_ on statically-prerendered
      pages — they can't carry a per-request nonce, so enforcing it would block
      their framework scripts and break hydration. Report-only observes without
      breaking. To **enforce**: ensure pages that need the nonce render
      dynamically (or add script hashes), then set `CSP_ENFORCE=true`. Wire a
      `report-uri`/`report-to` to collect violations during the rollout.
- [ ] `frame-ancestors 'none'` + `X-Frame-Options: DENY`, `nosniff`,
      `Referrer-Policy: strict-origin-when-cross-origin`, minimal
      `Permissions-Policy` — these hard headers are **always enforced**.
- [ ] `Strict-Transport-Security` is emitted **only in production**.

### Error handling & disclosure

- [ ] Auth failures return **generic** messages ("Invalid email or password")
      — no user-enumeration via differing responses or timing on
      login / reset / signup.
- [ ] Stack traces and internal error details are never sent to clients in
      production; errors are logged server-side via `logger` (`src/lib/logger.ts`)
      with secrets redacted.

---

## P2 — Medium (defence-in-depth & hygiene)

### Logging & observability

- [ ] `logger` redaction paths cover any new sensitive fields
      (`authorization`, `cookie`, `*.password`, `*.token`, `*.stripe-signature`).
      Audit new log call sites for accidental PII / secret logging.
- [ ] Observability (`src/instrumentation.ts`): if `SENTRY_DSN` is set, the
      tracker is actually wired (the starter warns when `@sentry/nextjs` is
      missing). PII scrubbing enabled before sending events.

### Dependencies & supply chain

- [ ] `pnpm audit` clean (or accepted-with-reason). Lockfile committed; no
      unexpected transitive additions in the diff.
- [ ] Renovate/Dependabot enabled; security patches for `next`, `better-auth`,
      `stripe`, `drizzle-orm`, `zod` reviewed promptly.

### Cookies, CORS & misc

- [ ] No permissive CORS on app routes; API routes only accept same-origin /
      intended callers. Stripe webhook is the only unauthenticated POST and is
      signature-gated.
- [ ] OAuth providers (Google/GitHub) are only enabled when **both** id+secret
      are present; redirect URIs are exact-matched in the provider console.
- [ ] Email links (verification, reset, magic-link) use
      `NEXT_PUBLIC_APP_URL` / `BETTER_AUTH_URL` — no open-redirect via
      user-supplied `callbackURL`; allowlist redirect targets.
- [ ] File `output: "standalone"` Docker image runs as non-root; no secrets
      baked into image layers (`SKIP_ENV_VALIDATION` only at build).

---

## Sign-off

| Date | Reviewer | Result (P0 clear?) | Notes |
| ---- | -------- | ------------------ | ----- |
|      |          |                    |       |

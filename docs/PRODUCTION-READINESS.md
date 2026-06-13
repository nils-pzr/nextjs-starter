# Production-Readiness Audit

A senior-reviewer assessment of the Acme SaaS starter: what was built, how it
was verified, its known limitations, and the checklists to take it live. This is
the audit deliverable — pair it with [`SECURITY.md`](../SECURITY.md) (the
recurring security checklist) and [`ARCHITECTURE.md`](./ARCHITECTURE.md) (how it
works).

**Status: production-ready as a foundation.** Every flow builds, type-checks,
lints, passes unit tests, and was exercised against a live Postgres at runtime.
A short list of deliberate, documented limitations is below — none are blockers
for a typical single-tenant SaaS, and each has a clear path forward.

---

## 1. What was built

### Core

- **Next.js 16.2.9** (App Router, `src/` dir, route groups `(marketing)` /
  `(auth)` / `(dashboard)`), **React 19.2**, **TypeScript 5 strict** (incl.
  `noUncheckedIndexedAccess`), **Tailwind CSS v4** (CSS-first, OKLCH tokens),
  **shadcn/ui** (radix-nova, `next-themes` dark mode).
- **Type-safe env** (`@t3-oss/env-nextjs` + Zod) with a server/client boundary
  enforced at the type level; validated on import, skippable for Docker builds.

### Authentication (Better Auth 1.6.18)

- Email + password **with mandatory email verification**, password reset.
- **Google + GitHub OAuth** — registered conditionally (only when creds present).
- **Magic link** — sign-in only (`disableSignUp`) so it can't bypass the
  verified-registration funnel.
- **Self-service account deletion** (email-confirmed).
- **Welcome email** on signup; database sessions + 5-min signed cookie cache.
- **Two-layer route protection**: optimistic cookie check in `src/proxy.ts`
  (Next 16's edge entrypoint — there is no `middleware.ts`) + authoritative
  `requireSession()` in the protected layout.
- **Rate limiting** on the sensitive auth routes (Better Auth `customRules`).

### Database (PostgreSQL 18 + Drizzle + postgres.js)

- Better Auth core tables + a `subscriptions` cache (1 row per user) + a
  `processed_webhook_events` idempotency ledger.
- Versioned migrations (`generate` → `migrate`), an idempotent seed, end-to-end
  inferred types. HMR-safe singleton client; transaction-pooler-aware.

### Billing (Stripe 22.2.1, API `2026-05-27.dahlia`)

- Tiered plans **Free / Pro / Enterprise × monthly/annual** from a typed `PLANS`
  catalog; **Checkout** + **Customer Portal** server actions.
- **Webhook**: raw-body signature verification, **atomic insert-first
  idempotency claim** (concurrency-safe), full-state **re-fetch from Stripe**
  (no stale-snapshot overwrites), de-duplicated notification emails gated on a
  live status.
- **Plan gating** reads the DB cache (Stripe is source of truth), with a
  free-tier safety net for missed events.

### Email (Resend + React Email)

- Six branded templates (verify, reset, magic-link, welcome, delete-account,
  billing-notification) over a shared layout; typed per-template senders.
- **Dev console fallback** (no key needed locally) and a **send-time** production
  guard (never throws into auth/webhook paths).

### UI & pages

- Landing, pricing, login/register/forgot/reset/verify, dashboard, settings
  (profile / password / appearance / danger zone), billing.
- Server-by-default with minimal client islands; shadcn `<Form>` + RHF + Zod;
  loading / error / not-found states; a11y baseline (labels, roles, skip links,
  heading semantics, focus, dark-mode-correct tokens).

### Infrastructure & DX

- Dev `docker-compose.yml` (Postgres 18, healthcheck, loopback-only port).
- Multi-stage **Dockerfile** (`output: standalone`, non-root, minimal runner) +
  `docker-compose.prod.yml` (migrate-then-serve, DB unpublished) + health route.
- **CSP** (nonce-based, report-only by default) + hardened security headers +
  env-aware rate limiter + **pino** logging with secret redaction.
- ESLint (flat) + Prettier (+ Tailwind sort), 30+ pnpm scripts, full env example.
- **Tests**: Vitest unit (22 passing) + integration project + Playwright e2e +
  **GitHub Actions CI** (typecheck → lint → test → build, with a Postgres
  service for integration).
- Docs: README, CONTRIBUTING, ARCHITECTURE, SECURITY, this audit.

### Verification performed

- `pnpm typecheck && pnpm lint && pnpm build && pnpm test:unit` — all green.
- Live DB: `db:migrate` + `db:seed` against Postgres 18; schema confirmed.
- Runtime: all routes serve (200 / 307-protected), `/api/health` OK, proxy
  redirect with `callbackURL`, **report-only CSP on static pages + nonce'd
  scripts on dynamic pages**, full **signup → DB row → rendered verification
  email**, **rate-limit 429** after the configured threshold, and **magic-link
  for a new email creates no user**.

---

## 2. Known limitations

| #   | Area            | Limitation                                                                                                              | Severity            | Path forward                                                                                                         |
| --- | --------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Security / CSP  | CSP ships **report-only**. It can't be _enforced_ on statically-prerendered pages (no per-request nonce).               | Low (by design)     | Make pages dynamic where the nonce is needed (or add hashes), wire `report-uri`, then set `CSP_ENFORCE=true`.        |
| 2   | Rate limiting   | Better Auth's limiter and the in-memory billing limiter are **per-instance**. Multi-instance prod needs shared storage. | Medium (prod scale) | Set `UPSTASH_*` (billing limiter) and a Better Auth secondary-storage adapter.                                       |
| 3   | Tenancy         | **Single-user only** — no teams/orgs/seats.                                                                             | By design           | Add the Better Auth organization plugin; move `subscription.userId` → `organizationId` (documented in ARCHITECTURE). |
| 4   | Webhooks        | `processed_webhook_events` grows unbounded (no auto-prune).                                                             | Low                 | Scheduled `DELETE … WHERE processed_at < now() - interval '90 days'`.                                                |
| 5   | Observability   | Sentry is an **optional stub** (`instrumentation.ts`); not wired.                                                       | Low                 | Add `@sentry/nextjs`, set `SENTRY_DSN`; source-map upload in CI.                                                     |
| 6   | Email timing    | Welcome email fires on account **creation** (before verification for the password path).                                | Low                 | Move to an `afterEmailVerification`-style hook if "welcome = verified" is desired.                                   |
| 7   | Marketing       | Footer links `/about`, `/blog`, `/contact`, `/privacy`, `/terms` are **placeholders that 404**.                         | Low                 | Add the pages, or remove the links.                                                                                  |
| 8   | Auth UX         | OAuth buttons render even when creds are unset (a click then errors).                                                   | Low                 | Gate the buttons on a server-exposed "enabled providers" list.                                                       |
| 9   | Background work | Webhook side-effects run **synchronously**.                                                                             | Low (current scale) | Enqueue (BullMQ/Redis) once side-effects grow; the idempotency ledger is the substrate.                              |
| 10  | E2E coverage    | Playwright specs are **smoke-level**; Stripe's hosted Checkout UI is not E2E-tested (third-party).                      | Low                 | Expand specs; test the webhook→DB path (already unit-covered) rather than the hosted page.                           |
| 11  | Stripe pinning  | Behavior is tied to API `2026-05-27.dahlia`.                                                                            | Info                | When bumping the SDK, update the `apiVersion` string together and re-run the webhook fixture tests.                  |

---

## 3. Recommended future improvements

**Before heavy production traffic**

1. Configure **Upstash** (or another shared store) and Better Auth secondary
   storage so rate limiting coordinates across instances (limitation #2).
2. Wire **Sentry** (#5) and a `report-to`/`report-uri` endpoint, then move the
   CSP to **enforce** (#1).
3. Add the **prune job** for the webhook ledger (#4) and DB backups (`pg_dump`).

**Product/DX extensions** 4. Replace placeholder marketing/legal pages (#7); gate OAuth buttons (#8). 5. A **usage-based / metered** billing example alongside the tiered plans. 6. An **audit-log** table for security-relevant events (login, password change,
plan change) — schema sketched in SECURITY.md. 7. **Teams/orgs** upgrade if multi-seat is needed (#3). 8. Broader **E2E + visual-regression** coverage; **i18n** scaffolding. 9. A **background-job** queue for heavy webhook side-effects (#9).

---

## 4. Deployment checklist

### Common (both targets)

- [ ] Create a real `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
- [ ] Set `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` to the public `https://` origin.
- [ ] Create OAuth apps (Google, GitHub); set redirect URIs to
      `${BETTER_AUTH_URL}/api/auth/callback/{google,github}`; set the 4 OAuth vars.
- [ ] Stripe: create 3 products × 2 prices (live mode), set the 6 `STRIPE_PRICE_*` + `STRIPE_SECRET_KEY` + `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- [ ] Register the webhook endpoint `https://<domain>/api/webhooks/stripe` for
      `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`,
      `invoice.payment_failed`; copy its signing secret to `STRIPE_WEBHOOK_SECRET`.
- [ ] Resend: verify the sending domain (SPF/DKIM/DMARC), set `RESEND_API_KEY`
      and `EMAIL_FROM` on that domain.
- [ ] Run migrations against the **direct/unpooled** DB URL before serving.
- [ ] (Recommended) Set `UPSTASH_*`, `SENTRY_DSN`, and eventually `CSP_ENFORCE=true`.

### Vercel (serverless)

- [ ] Managed Postgres (Neon/Supabase): `DATABASE_URL` = **pooled**,
      `DATABASE_URL_UNPOOLED` = **direct** (migrations/seed).
- [ ] Run `pnpm db:migrate` in CI (direct URL) before promoting the deployment —
      not inside a serverless function.
- [ ] Webhook + auth routes stay on the Node runtime (already configured).

### Self-host (Docker)

- [ ] Create `.env.production` with all secrets **including** `POSTGRES_USER` /
      `POSTGRES_PASSWORD` / `POSTGRES_DB` **and** a matching
      `DATABASE_URL=postgres://<user>:<pw>@db:5432/<db>` (internal host `db`).
- [ ] `docker compose -f docker-compose.prod.yml up -d --build` (the `migrate`
      one-shot runs before `app` starts).
- [ ] Front `app:3000` with a TLS-terminating reverse proxy (Caddy/Traefik/nginx).
- [ ] Schedule `pg_dump` backups of the `pgdata` volume.

### Acceptance gate (run on a fresh clone)

- [ ] `pnpm install && pnpm db:up && pnpm db:migrate && pnpm db:seed`
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- [ ] Smoke: register → verify (console in dev) → sign in → upgrade (Stripe test)
      → portal → confirm the dashboard reflects the new plan.

---

## 5. Environment variable checklist

Validated by `src/env.ts`; full annotated list in `.env.example`. **R** =
required at boot, **O** = optional (graceful fallback).

| Variable                                                                                  | R/O | Notes                                                                                            |
| ----------------------------------------------------------------------------------------- | --- | ------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_APP_URL`                                                                     | R   | Public origin; used for absolute URLs + trusted origins.                                         |
| `DATABASE_URL`                                                                            | R   | App connection (pooled on serverless).                                                           |
| `DATABASE_URL_UNPOOLED`                                                                   | O   | Direct URL for migrations/seed (serverless). Falls back to `DATABASE_URL`.                       |
| `DATABASE_POOLER`                                                                         | O   | `transaction` when behind PgBouncer (disables prepared statements).                              |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`                                     | O\* | Initialize the Postgres container. **Required for the prod compose**; must match `DATABASE_URL`. |
| `BETTER_AUTH_SECRET`                                                                      | R   | ≥32 chars; `openssl rand -base64 32`. Rotating invalidates all sessions.                         |
| `BETTER_AUTH_URL`                                                                         | R   | Auth base URL (public origin in prod).                                                           |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                                               | O   | Google OAuth — provider enabled only when both set.                                              |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`                                               | O   | GitHub OAuth — provider enabled only when both set.                                              |
| `STRIPE_SECRET_KEY`                                                                       | R   | `sk_…`.                                                                                          |
| `STRIPE_WEBHOOK_SECRET`                                                                   | R   | `whsec_…` (from `pnpm stripe:listen` locally, or the dashboard).                                 |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`                                                      | O   | `pk_…` (only needed for client-side Stripe.js).                                                  |
| `STRIPE_PRICE_PRO_MONTHLY` / `_PRO_ANNUAL` / `_ENTERPRISE_MONTHLY` / `_ENTERPRISE_ANNUAL` | O   | `price_…`; a plan/interval without a price disables its checkout CTA.                            |
| `RESEND_API_KEY`                                                                          | O→R | Optional in dev (console fallback); **required in production**.                                  |
| `EMAIL_FROM`                                                                              | R   | Has a default; set to an address on your verified domain in prod.                                |
| `EMAIL_REPLY_TO`                                                                          | O   | Monitored support inbox.                                                                         |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`                                     | O   | Distributed rate limiting; in-memory fallback otherwise (warns in prod).                         |
| `CSP_ENFORCE`                                                                             | O   | `true` switches CSP from report-only to enforcing (verify pages first).                          |
| `SENTRY_DSN`                                                                              | O   | Enables the optional Sentry hook.                                                                |
| `SKIP_ENV_VALIDATION`                                                                     | O   | `1` only for the Docker build stage.                                                             |

\* Optional for local dev (compose defaults to `app/app/app`), **required** for
the production compose.

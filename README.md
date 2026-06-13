<div align="center">

# Acme — Next.js 16 SaaS Starter

**A production-grade, single-tenant SaaS template you can deploy this afternoon.**

Authentication, Stripe billing, transactional email, Postgres, Docker, and a hardened security baseline — wired together, type-safe end to end, and green on `typecheck`, `lint`, and `build`.

</div>

---

Most "SaaS starters" are a login form bolted to a marketing page. This one ships the parts that are actually hard: a Stripe integration where the webhook is the source of truth and the database is a reconciled cache, a Better Auth setup with email verification and OAuth account linking, a nonce-based CSP applied at the edge, and an environment layer that fails the build the moment a secret is missing.

It is deliberately **single-user**: one user, one Stripe customer, one subscription. No teams, no orgs, no seat management. That constraint keeps the data model honest and the code readable — and it is a clean base to grow from.

```bash
corepack enable && pnpm install
pnpm db:up
cp .env.example .env          # generate BETTER_AUTH_SECRET, fill in what you have
pnpm db:migrate && pnpm db:seed
pnpm dev                      # → http://localhost:3000
```

**Under five minutes from clone to a running app — with no third-party keys.** In local dev the app degrades gracefully: emails (verification links, magic links, reset links) print to your terminal, OAuth buttons stay hidden until you add credentials, and only live Stripe Checkout needs test keys. See [Quick start](#quick-start).

---

## Features

### Authentication — Better Auth

- **Email & password** with mandatory email verification (scrypt password hashing — memory-hard, never plaintext).
- **Password reset** via single-use, time-limited tokens.
- **Magic-link** sign-in (passwordless, 5-minute links).
- **OAuth** with Google and GitHub — auto-registered only when both client id and secret are present, so a half-configured provider never shows a broken button. Account linking is enabled for trusted providers.
- **Sessions** are `HttpOnly`, `SameSite=Lax`, `Secure` in production, with a short-lived cookie cache for fast reads.

### Billing — Stripe

- **Three tiers** (Free / Pro / Enterprise) with monthly & annual prices, defined once in code and reconciled against Stripe.
- **Hosted Checkout** and the **Billing Portal** (upgrade, downgrade, cancel, manage cards, view invoices) — Stripe owns the UI.
- **Webhooks as the source of truth.** Every relevant event is signature-verified, deduplicated against an idempotency ledger, and projected into a DB-cached `subscriptions` row. Out-of-order and replayed deliveries converge to the same state.
- **Feature gating & usage limits** derived from the cached row — zero Stripe calls on hot paths.
- A **reconcile script** repairs any drift from missed webhooks.

### Email — Resend + React Email

- Transactional templates (verify, reset, magic-link, welcome, billing notifications) authored as React components.
- **No Resend key in dev?** Emails log to the console so you can grab links instantly.
- Resend idempotency keys dedupe retried sends; failures are normalized into a result and never throw into an auth or webhook flow.

### Data — Postgres + Drizzle ORM

- Type-safe schema, generated migrations, a standalone migrator, and an idempotent seed.
- Stripe `subscription_status` mirrored as a Postgres enum so the union can never drift from the column.
- Connection singleton that survives HMR and is pooler-aware (`prepare: false` under PgBouncer / transaction pooling).

### Security (see [SECURITY.md](./SECURITY.md))

- Nonce-based **Content-Security-Policy** + a full security-header baseline applied in `src/proxy.ts` at the edge.
- Type-safe env with a hard **server/client boundary** — a server secret referenced in client code throws.
- Idempotent, signature-verified webhooks; rate-limiting hooks for auth and billing surfaces; generic auth errors (no user enumeration).

### Developer experience

- **Next.js 16** App Router (`src/`), **React 19**, **TypeScript strict** with `noUncheckedIndexedAccess`.
- **Tailwind v4** (CSS-first, OKLCH tokens) + **shadcn/ui** (radix-nova) + **next-themes** dark mode.
- ESLint + Prettier (with Tailwind class sorting), Docker for local Postgres, Vitest + Playwright scripts, and a one-command `pnpm setup`.

---

## Tech stack

| Layer           | Choice                                          | Version     |
| --------------- | ----------------------------------------------- | ----------- |
| Framework       | Next.js (App Router, `src/` dir)                | 16.2.9      |
| UI runtime      | React / React DOM                               | 19.2        |
| Language        | TypeScript (strict, `noUncheckedIndexedAccess`) | 5.x         |
| Styling         | Tailwind CSS (CSS-first, OKLCH tokens)          | v4          |
| Components      | shadcn/ui (radix-nova) on `radix-ui`            | —           |
| Dark mode       | next-themes                                     | 0.4         |
| Auth            | Better Auth (+ magic-link plugin)               | 1.6         |
| Database        | PostgreSQL                                      | 18          |
| ORM             | Drizzle ORM + drizzle-kit                       | 0.45 / 0.31 |
| Payments        | Stripe (API `2026-05-27.dahlia`)                | SDK 22      |
| Email           | Resend + React Email                            | 6 / 1       |
| Validation      | Zod                                             | 4           |
| Forms           | react-hook-form + `@hookform/resolvers`         | 7 / 5       |
| Rate limiting   | Upstash Ratelimit + Redis (in-memory fallback)  | 2 / 1       |
| Logging         | pino (+ pino-pretty in dev)                     | 10          |
| Toasts          | sonner                                          | 2           |
| Testing         | Vitest + Playwright                             | 4 / 1.6     |
| Package manager | pnpm                                            | 10.20       |
| Node            | —                                               | ≥ 22        |

---

## Quick start

### Prerequisites

- **Node ≥ 22** and **pnpm 10** (via Corepack — no global install needed).
- **Docker** (for the local Postgres container) — or any reachable Postgres 18.

### 1. Install

```bash
corepack enable        # activates the pnpm version pinned in package.json
pnpm install
```

### 2. Start the database

```bash
pnpm db:up             # docker compose up -d db  (Postgres 18, bound to 127.0.0.1:5432)
```

### 3. Configure environment

```bash
cp .env.example .env
```

The only value you must set to boot is `BETTER_AUTH_SECRET`:

```bash
openssl rand -base64 32     # paste into BETTER_AUTH_SECRET in .env
```

The default `DATABASE_URL` already matches the Docker container. Everything else is optional in dev (see [Environment variables](#environment-variables)).

### 4. Migrate and seed

```bash
pnpm db:migrate        # apply SQL migrations
pnpm db:seed           # insert a demo user (demo@example.com), idempotent
```

### 5. Run

```bash
pnpm dev               # → http://localhost:3000
```

> **Shortcut:** `pnpm setup` runs steps 2–4 in one shot (`cp -n .env.example .env && db:up && db:migrate && db:seed`). You still need to set `BETTER_AUTH_SECRET`, then `pnpm dev`.

### What works without third-party keys

| Capability                                        | Without keys (dev)                              | With keys                  |
| ------------------------------------------------- | ----------------------------------------------- | -------------------------- |
| Email/password sign-up, verify, reset, magic link | ✅ — the email **link prints to your terminal** | Sent via Resend            |
| Google / GitHub OAuth                             | Buttons hidden (provider unregistered)          | Live OAuth                 |
| Stripe Checkout / Portal                          | Needs test keys to reach Stripe                 | Live test-mode checkout    |
| Webhooks                                          | Run `pnpm stripe:listen` with the Stripe CLI    | Dashboard endpoint in prod |

So you can register, verify your email from the console, and explore the entire app before signing up for a single SaaS.

---

## Scripts

| Script                                     | What it does                                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `pnpm dev`                                 | Start the Next.js dev server (HMR).                                                          |
| `pnpm build`                               | Production build (validates env, emits a standalone server).                                 |
| `pnpm start`                               | Run the production build.                                                                    |
| `pnpm setup`                               | One-shot: copy `.env`, start DB, migrate, seed.                                              |
| `pnpm lint` / `pnpm lint:fix`              | ESLint (with `--fix`).                                                                       |
| `pnpm format` / `pnpm format:check`        | Prettier write / check.                                                                      |
| `pnpm typecheck`                           | `tsc --noEmit`.                                                                              |
| `pnpm db:up` / `pnpm db:down`              | Start / stop the Postgres container.                                                         |
| `pnpm db:reset`                            | Tear down (with volume), recreate, migrate, seed.                                            |
| `pnpm db:generate`                         | Generate a SQL migration from schema changes.                                                |
| `pnpm db:migrate`                          | Apply migrations (runs `src/db/migrate.ts`).                                                 |
| `pnpm db:push`                             | Push the schema directly to the DB (prototyping only).                                       |
| `pnpm db:studio`                           | Open Drizzle Studio.                                                                         |
| `pnpm db:seed`                             | Seed the demo user (idempotent; refuses to run in prod without `ALLOW_SEED=true`).           |
| `pnpm email:dev`                           | React Email preview server on port 3001 (renders `src/emails`).                              |
| `pnpm stripe:listen`                       | Forward Stripe webhooks to `localhost:3000/api/webhooks/stripe` (prints the signing secret). |
| `pnpm stripe:reconcile`                    | Repair DB drift from missed webhooks (`DRY_RUN=true` to report only).                        |
| `pnpm test`                                | Run all Vitest projects once.                                                                |
| `pnpm test:watch`                          | Vitest in watch mode.                                                                        |
| `pnpm test:unit` / `pnpm test:integration` | Run a single Vitest project.                                                                 |
| `pnpm test:e2e`                            | Run Playwright end-to-end tests.                                                             |
| `pnpm docker:build`                        | Build the production image (`Dockerfile`).                                                   |
| `pnpm docker:up`                           | Fully containerized dev (`--profile full`: app + DB).                                        |
| `pnpm docker:prod`                         | Bring up the production compose stack (`docker-compose.prod.yml`).                           |

---

## Environment variables

All variables are validated by `src/env.ts` (powered by `@t3-oss/env-nextjs` + Zod) on import — a missing or malformed value **fails the build**, never a 3 a.m. runtime surprise. Empty strings are treated as unset, so optional integrations fall back cleanly. See `.env.example` for the annotated template.

### App

| Variable              | Required | Notes                                                                          |
| --------------------- | -------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_APP_URL` | ✅       | Public base URL (e.g. `http://localhost:3000`). Used for email links and CORS. |
| `NODE_ENV`            | —        | `development` \| `test` \| `production` (defaults to `development`).           |
| `SKIP_ENV_VALIDATION` | —        | Set to `1` **only** during the Docker build stage to skip validation.          |

### Database

| Variable                | Required | Notes                                                                                                      |
| ----------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | ✅       | Connection string. Default matches the Docker container. The runtime app uses the **pooled** URL.          |
| `DATABASE_URL_UNPOOLED` | —        | Direct/unpooled URL for **migrations & seed** on serverless Postgres (Neon/Supabase). Leave blank locally. |
| `DATABASE_POOLER`       | —        | Set to `transaction` only behind PgBouncer / a transaction pooler (disables prepared statements).          |

### Auth (Better Auth)

| Variable             | Required | Notes                                                 |
| -------------------- | -------- | ----------------------------------------------------- |
| `BETTER_AUTH_SECRET` | ✅       | ≥ 32 chars. Generate with `openssl rand -base64 32`.  |
| `BETTER_AUTH_URL`    | ✅       | Auth base URL (usually equals `NEXT_PUBLIC_APP_URL`). |

### OAuth (optional)

A provider is registered **only when both** its id and secret are present.

| Variable                                    | Notes                                                                                                                                                                        |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials → OAuth client (Web). Redirect URI: `${BETTER_AUTH_URL}/api/auth/callback/google`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub → Settings → Developer settings → OAuth Apps. Callback URL: `${BETTER_AUTH_URL}/api/auth/callback/github`.                                                            |

### Stripe

| Variable                             | Required | Notes                                                                                                              |
| ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `STRIPE_SECRET_KEY`                  | ✅       | `sk_test_…` (test) or `sk_live_…`. From Stripe → Developers → API keys.                                            |
| `STRIPE_WEBHOOK_SECRET`              | ✅       | `whsec_…`. **Locally:** the value printed by `pnpm stripe:listen`. **Prod:** from your Dashboard webhook endpoint. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | —        | `pk_test_…` / `pk_live_…` (only if you mount Stripe.js client-side).                                               |
| `STRIPE_PRICE_PRO_MONTHLY`           | —        | `price_…` for Pro / monthly.                                                                                       |
| `STRIPE_PRICE_PRO_ANNUAL`            | —        | `price_…` for Pro / annual.                                                                                        |
| `STRIPE_PRICE_ENTERPRISE_MONTHLY`    | —        | `price_…` for Enterprise / monthly.                                                                                |
| `STRIPE_PRICE_ENTERPRISE_ANNUAL`     | —        | `price_…` for Enterprise / annual.                                                                                 |

> Create **3 products × 2 prices** in Stripe, then paste each price id. **Test- and live-mode ids differ** — keep two sets of values. Checkout for any plan/interval whose price id is unset is simply unavailable (the action throws a clear error), so you can ship with only the tiers you've configured.

### Email (Resend)

| Variable         | Required  | Notes                                                                                                                    |
| ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------ |
| `RESEND_API_KEY` | prod only | `re_…` from [Resend](https://resend.com/api-keys). **Blank in dev → emails log to the console.** Required in production. |
| `EMAIL_FROM`     | —         | Defaults to `Acme <onboarding@resend.dev>`. Use a verified domain in prod.                                               |
| `EMAIL_REPLY_TO` | —         | Optional reply-to address.                                                                                               |

### Rate limiting (optional)

| Variable                                              | Notes                                                                                                                                                    |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | From [Upstash](https://upstash.com/). When unset, an in-memory limiter is used (dev-only; **configure Upstash in production** for distributed limiting). |

### Observability (optional)

| Variable     | Notes                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SENTRY_DSN` | When set, `src/instrumentation.ts` wires observability. `@sentry/nextjs` is **not** bundled — add it to enable (a notice is logged until you do). |

---

## Project structure

```
.
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...all]/route.ts   # Better Auth catch-all handler
│   │   │   ├── health/route.ts          # liveness probe (DB-free)
│   │   │   └── webhooks/stripe/route.ts # signature-verified Stripe receiver (nodejs runtime)
│   │   ├── globals.css                  # Tailwind v4 + OKLCH design tokens
│   │   └── layout.tsx                   # root layout: fonts, providers, <Toaster/>
│   ├── components/
│   │   ├── ui/                          # shadcn primitives — presentational only, no app logic
│   │   ├── providers.tsx                # client provider tree (theme, future contexts)
│   │   └── theme-provider.tsx           # next-themes wrapper
│   ├── db/
│   │   ├── schema/{auth,billing}.ts     # Drizzle tables (auth core + subscriptions/idempotency)
│   │   ├── index.ts                     # HMR-safe, pooler-aware connection singleton
│   │   ├── migrate.ts  seed.ts          # standalone runners (read process.env directly)
│   │   └── types.ts                     # inferred row types + SubscriptionStatus
│   ├── emails/                          # React Email templates + shared layout/brand
│   ├── lib/
│   │   ├── auth/                        # auth.ts (server), auth-client.ts, server-session.ts
│   │   ├── billing/                     # plans, checkout, portal, customer, subscription,
│   │   │                                #   gating, events (webhook dispatch), stripe client
│   │   ├── email/                       # client, config, send, templates, index (public API)
│   │   ├── security/                    # csp.ts (nonce), headers.ts — edge-safe
│   │   ├── validations/                 # shared Zod form schemas (auth, settings)
│   │   └── ratelimit.ts  logger.ts  utils.ts
│   ├── env.ts                           # type-safe env (server/client boundary)
│   ├── instrumentation.ts               # optional Sentry hook
│   └── proxy.ts                         # Next 16 edge proxy: route protection + CSP/headers
├── drizzle/                             # generated SQL migrations + meta journal
├── scripts/stripe-reconcile.ts          # drift repair against Stripe
├── docker-compose.yml                   # local Postgres (+ opt-in `full` app profile)
├── next.config.ts                       # output: "standalone", image domains, env validation
├── SECURITY.md                          # prioritised security audit checklist
├── docs/ARCHITECTURE.md                 # developer-facing architecture deep-dive
└── docs/PRODUCTION-READINESS.md         # audit: what's built, limits, deploy checklists
```

---

## Architecture

A fuller treatment lives in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md). The essentials:

- **Route groups.** Protected app pages live under `(dashboard)/*` (guarded by a `requireSession()` server check in the group layout), auth pages under `(auth)/*`, and public marketing under `(marketing)/*`. The protected prefixes `/dashboard`, `/settings`, and `/billing` are also gated optimistically at the edge.
- **Server by default.** Components are Server Components unless they need interactivity. Pages fetch on the server and pass serializable props down; `"use client"` lives only on leaf components (forms, toggles, buttons that call server actions).
- **`src/proxy.ts`, not `middleware.ts`.** Next 16 renames the edge entrypoint to `proxy.ts`. It does an **optimistic** cookie presence check for redirects and applies the nonce-based CSP + security headers. **It is not authorization** — the authoritative check is `requireSession()` in a Server Component, re-verified on every protected load and action.
- **Stripe is the source of truth.** Money lives in Stripe. The DB `subscriptions` table is a cache, kept in sync by **signature-verified, idempotent webhooks**. Reads (gating, the billing page) hit only the cache.
- **Single-user tenancy.** One user → one Stripe customer → one subscription (`subscriptions.userId` is the primary key). Free-tier users have **no** row.

---

## How-to recipes

### Add a shadcn/ui component

```bash
pnpm dlx shadcn@latest add <component>
```

It lands in `src/components/ui/` (radix-nova style, configured in `components.json`). Keep these presentational — **no app logic in `components/ui`** (see [CONTRIBUTING.md](./CONTRIBUTING.md)).

### Add an OAuth provider

1. Add the credentials to `src/env.ts` (`server` block) and `.env.example`.
2. In `src/lib/auth/auth.ts`, register it conditionally — copy the existing Google/GitHub pattern so the provider is only enabled when **both** id and secret are present.
3. Configure the redirect URI in the provider console: `${BETTER_AUTH_URL}/api/auth/callback/<provider>`.

### Add a plan

1. Add a Stripe product + monthly/annual prices; put the price ids in `.env` and `src/env.ts`.
2. Extend `PLAN_IDS`, `PLANS`, and `PLAN_RANK` in `src/lib/billing/plans.ts` / `gating.ts` with the new tier's display price, `features`, and `limits`.
3. The `plan` column is a free-form string resolved from the price id, so **no migration is required** to add a tier.

### Run migrations

- **`pnpm db:generate`** — diff the schema and emit a new SQL file in `drizzle/`. Commit it.
- **`pnpm db:migrate`** — apply committed migrations (CI, prod, teammates). Runs against the **direct/unpooled** connection.
- **`pnpm db:push`** — push the schema straight to the DB without a migration file. **Prototyping only**, never in production.

### Test Stripe webhooks locally

```bash
pnpm stripe:listen          # prints whsec_… → paste into STRIPE_WEBHOOK_SECRET
stripe trigger checkout.session.completed   # in another terminal
```

The CLI forwards verified events to `/api/webhooks/stripe`; the handler dedupes and projects them into the DB.

### Preview emails

```bash
pnpm email:dev              # React Email preview on http://localhost:3001
```

Renders everything in `src/emails` with live reload.

---

## Deployment

### Vercel

1. Import the repo; the framework auto-detects as Next.js.
2. Set env vars. Use the **pooled** `DATABASE_URL` for the app and the **direct** `DATABASE_URL_UNPOOLED` for migrations (set `DATABASE_POOLER=transaction` if your pooler is transaction-mode).
3. The Stripe webhook route and the Better Auth handler run on the **Node.js runtime** (raw-body signature verification and Node-only deps need it) — Vercel honors the `runtime = "nodejs"` export automatically.
4. Run `pnpm db:migrate` as part of your deploy/release step (against the direct URL).
5. Add a Stripe Dashboard webhook endpoint pointing at `https://<your-domain>/api/webhooks/stripe` and copy its signing secret into `STRIPE_WEBHOOK_SECRET`.

### Self-host (Docker)

`next.config.ts` sets `output: "standalone"`, producing a minimal self-contained server.

```bash
pnpm docker:prod            # docker compose -f docker-compose.prod.yml up -d --build
```

- Run `pnpm db:migrate` once against your production database as a release step (a one-shot migrate container or pre-start job).
- Put a reverse proxy (Caddy / nginx / Traefik) in front to terminate TLS; the app emits HSTS only in production.
- `/api/health` is a cheap, DB-free probe for your orchestrator's `HEALTHCHECK`. Inject real env at runtime (the build stage uses `SKIP_ENV_VALIDATION=1`, so no secrets are baked into image layers).

> **Postgres 18 volume convention:** Postgres 18 stores data in a major-version subdirectory, so the compose file mounts the **parent** (`/var/lib/postgresql`), not `/var/lib/postgresql/data` (which errors on the v18 image). The local DB port is bound to `127.0.0.1` only — never exposed on `0.0.0.0`.

---

## Testing

| Layer       | Command                 | Scope                                                      |
| ----------- | ----------------------- | ---------------------------------------------------------- |
| Unit        | `pnpm test:unit`        | Pure logic — plan resolution, gating, validation, mappers. |
| Integration | `pnpm test:integration` | DB-backed flows against a real Postgres.                   |
| End-to-end  | `pnpm test:e2e`         | Playwright browser flows (auth, billing).                  |
| All         | `pnpm test`             | Every Vitest project once.                                 |

Run the full gate before pushing:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

---

## Security

A prioritised, file-linked audit checklist (P0/P1/P2) lives in [**SECURITY.md**](./SECURITY.md). Walk it before every release — P0 items are release blockers.

---

## License

MIT. Replace "Acme" with your product, and ship.

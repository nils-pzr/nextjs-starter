# Architecture

Developer-facing deep-dive into how the Acme starter is built. For setup and scripts, see the [README](../README.md); for the security audit checklist, see [SECURITY.md](../SECURITY.md).

The guiding principles:

1. **Single-user tenancy.** One user → one Stripe customer → one subscription. No teams, no seats, no org hierarchy.
2. **Stripe is the source of truth for money.** The database is a reconciled cache, kept in sync by signature-verified, idempotent webhooks.
3. **Server by default.** Secrets and data access live on the server; the client gets serializable props and a thin auth client.
4. **Validate at the boundary, fail at the build.** Env is validated on import; untrusted input is validated with Zod before it is trusted.

---

## Domain layout

Application logic is organised by domain under `src/lib/`. Each domain has a clear public surface and is `server-only` where it touches secrets or the database.

```
src/lib/
├── auth/
│   ├── auth.ts            server-only · Better Auth instance (DB adapter, providers, plugins)
│   ├── auth-client.ts     browser · createAuthClient (signIn/signUp/signOut/useSession/…)
│   └── server-session.ts  server-only · getServerSession() / requireSession()
├── billing/
│   ├── plans.ts           plan catalogue · PLANS, PLAN_IDS, planFromPriceId, priceIdFor
│   ├── stripe.ts          server-only · pinned Stripe client (API 2026-05-27.dahlia)
│   ├── customer.ts        server-only · ensureStripeCustomer (txn-safe, idempotent)
│   ├── checkout.ts        "use server" · createCheckoutSession → redirect to Checkout
│   ├── portal.ts          "use server" · createPortalSession → redirect to Billing Portal
│   ├── subscription.ts    server-only · DB-cache read + upsert/sync/delete from Stripe
│   ├── gating.ts          server-only · getUserPlan / requirePlan / hasFeature / limits
│   └── events.ts          server-only · handleStripeEvent (webhook dispatch + idempotency)
├── email/
│   ├── index.ts           public API · sendVerifyEmail / sendResetPasswordEmail / …
│   ├── templates.ts       server-only · binds React Email templates → sendEmail
│   ├── send.ts            server-only · render + Resend (console fallback in dev)
│   ├── config.ts          resolved config from env
│   └── client.ts          Resend client (or null when no key)
├── security/
│   ├── csp.ts             edge-safe · generateNonce / buildCsp (nonce-based CSP)
│   └── headers.ts         edge-safe · securityHeaders(nonce) baseline
├── validations/           shared Zod form schemas (auth, settings)
├── ratelimit.ts           Upstash limiters (in-memory fallback)
└── logger.ts              pino logger with secret redaction
```

**Import discipline:** call sites import a domain's _public_ entrypoint (e.g. `@/lib/email`, `@/lib/auth/server-session`), not its internal modules. `server-only` modules throw if imported into client code; the security modules are deliberately `server-only`-free so they can run in the Edge proxy.

---

## Database schema

Drizzle ORM over PostgreSQL 18. Schema lives in `src/db/schema/`, split into `auth.ts` (Better Auth core) and `billing.ts` (subscriptions + webhook idempotency). `casing: "snake_case"` maps camelCase TS keys to snake_case columns.

```
┌──────────────────────────────┐
│ user                         │   Better Auth core. The only app-specific
│──────────────────────────────│   column is stripe_customer_id (1:1 link to
│ id (PK)                       │   Stripe). Free-tier users have NO subscription
│ name, email (unique)         │   row.
│ email_verified               │
│ image                        │
│ stripe_customer_id (unique)  │◄──┐ 1:1
│ created_at, updated_at       │   │
└──────────────────────────────┘   │
        ▲ 1                         │
        │ N (cascade delete)        │
┌───────┴──────────┐  ┌─────────────┴───┐  ┌──────────────────────┐
│ session          │  │ account         │  │ verification         │
│ token (unique)   │  │ provider_id     │  │ identifier, value    │
│ expires_at       │  │ access/refresh  │  │ expires_at           │
│ ip, user_agent   │  │ password (scrypt)│ │ (email/reset/magic)  │
└──────────────────┘  └─────────────────┘  └──────────────────────┘

┌────────────────────────────────────────┐
│ subscriptions                          │   1 row per user (user_id IS the PK).
│────────────────────────────────────────│   DB-cached projection of Stripe.
│ user_id (PK, FK→user, cascade)         │   Free users have no row at all.
│ stripe_customer_id                     │
│ stripe_subscription_id (unique)        │
│ stripe_price_id                        │
│ plan        ("pro" | "enterprise")     │   resolved from price id
│ interval    ("monthly" | "annual")     │   resolved from price id
│ status      subscription_status enum   │   mirrors Stripe statuses
│ current_period_end                     │
│ cancel_at_period_end                   │
│ created_at, updated_at                 │
└────────────────────────────────────────┘

┌────────────────────────────────────────┐
│ processed_webhook_events               │   Idempotency ledger. Stripe event.id
│────────────────────────────────────────│   is inserted after successful handling;
│ id (PK = Stripe event.id)              │   a conflict means "already processed".
│ type, processed_at                     │
└────────────────────────────────────────┘
```

The `subscription_status` Postgres enum (`trialing`, `active`, `past_due`, `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused`) mirrors Stripe's values, and `SubscriptionStatus` in `db/types.ts` is derived from it so the TS union can never drift from the column.

### The 1-user : 1-subscription model & Stripe sync

`subscriptions.userId` is the **primary key** — there can only ever be one subscription per user. A user with no row is, by definition, on the **free** tier (there is no `plan = "free"` row; free is the absence of a row). The row is never the source of truth for billing: it is a cache that Stripe webhooks keep current. `subscription.ts` provides the full-state upsert/sync/delete primitives; `gating.ts` reads the cache (and treats an expired `current_period_end` or non-live status as free, a safety net for a missed `deleted` webhook).

---

## Auth flows (Better Auth)

Configured in `src/lib/auth/auth.ts`: Drizzle adapter (`provider: "pg"`), email+password with **mandatory verification**, magic-link plugin, conditional Google/GitHub OAuth, and `nextCookies()` last so `Set-Cookie` headers flush correctly. Email side effects are fired with `void` so a slow mail provider never blocks the auth response.

### Sign-up + email verification

```
Browser                       Server (Better Auth)              Email
  │  signUp.email({...})            │                              │
  ├────────────────────────────────►  create user (unverified)    │
  │                                 │  scrypt-hash password        │
  │                                 │  send verification email ────► verify link
  │  ◄──────────────────────────────  (no auto sign-in)            │  (dev: console)
  │                                                                │
  │  click verify link → /api/auth/...                            │
  ├────────────────────────────────►  mark email_verified=true     │
  │  ◄──────────────────────────────  auto sign-in after verify    │
```

### OAuth (Google / GitHub)

```
Browser  signIn.social({provider})         Provider           Server
  │  ───────────────────────────────►  consent screen           │
  │                                    ──── callback ──────────► /api/auth/callback/<provider>
  │                                                              │  upsert account, link to
  │  ◄──────────────────────────────────────────────────────────  user (trusted-provider
  │                       session cookie set                     │  account linking enabled)
```

A provider only exists if **both** id and secret are set in env — otherwise the button is hidden and there is no broken callback.

### Magic link

`signIn.magicLink({ email })` → server generates a 5-minute single-use link → emailed (console in dev) → clicking it establishes a session.

### Password reset

`requestPasswordReset({ email, redirectTo })` → time-limited single-use token emailed → `resetPassword({ newPassword, token })` sets the new scrypt hash. Responses are generic to avoid user enumeration.

### Reading the session

- **Server (RSC / route handlers / server actions):** `getServerSession()` (React-`cache`d per request) or `requireSession()` (redirects to `/login`). This is the authoritative boundary.
- **Client:** `useSession()` from `@/lib/auth/auth-client` for reactive UI only.
- **Edge (`proxy.ts`):** an optimistic cookie _presence_ check for fast redirects — never trusted as authorization.

---

## Billing flows

The whole flow is **Checkout → webhook → DB cache → gating**. The app never writes subscription state from client input; it only ever projects Stripe's truth.

```
                    ┌─────────────────────── createCheckoutSession (server action) ───────────┐
                    │  requireSession → reject free → priceIdFor(plan,interval)               │
 Browser  ──form──► │  → ensureStripeCustomer (txn-safe, idempotent)                          │
 (Pricing/Billing)  │  → stripe.checkout.sessions.create({mode:"subscription", metadata.userId})│
                    └───────────────────────────────────────────┬─────────────────────────────┘
                                                                 │ redirect()
                                                                 ▼
                                                         Stripe Hosted Checkout
                                                                 │ payment
                                                                 ▼
   ┌──────────────────────── POST /api/webhooks/stripe (runtime: nodejs) ─────────────────────┐
   │  read RAW body  →  constructEventAsync(body, sig, WEBHOOK_SECRET)   [reject 400 on fail]  │
   │  dedup against processed_webhook_events  →  dispatch by event.type  →  insert event.id     │
   └───────────────────────────────────────────┬──────────────────────────────────────────────┘
                                                │  handleStripeEvent (events.ts)
                                                ▼
        checkout.session.completed ─┐
        customer.subscription.*     ├─► syncSubscription / upsertFromStripeSubscription
        invoice.paid|payment_failed ┘      → planFromPriceId → write subscriptions row (full-state upsert)
        customer.subscription.deleted ────► deleteSubscription (row removed → user falls back to free)
                                                │
                                                ▼ best-effort, never throws
                                       sendBillingNotificationEmail
                                                │
                                                ▼
                        gating.ts: getUserPlan / requirePlan / hasFeature / checkLimit
                                   (single indexed read of the cache — NO Stripe calls)
```

Key invariants:

- **Webhook runtime is `nodejs`** and the **raw body is read before any parsing** (`req.text()`), then the signature is verified. Parsing first would break the HMAC check and let forged events through.
- **Idempotent & full-state.** Every handler writes the complete current state, and `event.id` is recorded in `processed_webhook_events`, so replays and out-of-order deliveries converge. On a transient failure the route returns 500 so Stripe retries with backoff.
- **`userId` is stamped** into Checkout session + subscription metadata so the webhook can map a Stripe subscription back to the app user (with a fallback lookup by `stripe_customer_id`).
- **Unknown/unconfigured price → no cached row** (treated as free) rather than a guessed plan.
- **Portal** (`createPortalSession`) sends the user to Stripe to manage cards, invoices, and plan changes; the resulting events flow back through the same webhook path.
- **`stripe:reconcile`** walks every customer and repairs DB drift from any missed webhook — Stripe remains canonical.

---

## Email layer

Transactional email is a small domain with a single public entrypoint (`@/lib/email`). Templates are React Email components in `src/emails/` (verify, reset, magic-link, welcome, billing-notification) sharing a brand layout.

```
auth.ts / events.ts ──► @/lib/email (index)
                              │  sendVerifyEmail / sendResetPasswordEmail /
                              │  sendMagicLinkEmail / sendWelcomeEmail /
                              │  sendBillingNotificationEmail
                              ▼
                        templates.ts ──► render React template → sendEmail()
                              ▼
                          send.ts
                     ┌────────┴─────────┐
            RESEND_API_KEY set?     not set
                     │                  │
              Resend.emails.send   dev: log rendered text to console (ok)
              (idempotencyKey)     prod: log error, return {ok:false} (never throws)
```

Sends **never throw** — they return a discriminated `SendResult`, so a slow or failed mail provider can't 500 a signup or a webhook. In dev without a key, the rendered link is printed to the console (grab verify/magic-link URLs there). Preview templates with `pnpm email:dev` (port 3001).

---

## Environment strategy

`src/env.ts` (`@t3-oss/env-nextjs` + Zod) is the single env gateway:

- **`server` block** — never shipped to the browser; referencing one of these in client code throws. Holds all secrets (Stripe, auth, DB, Resend, Upstash).
- **`client` block** — `NEXT_PUBLIC_*` only, listed in `experimental__runtimeEnv` so Next.js can inline them.
- **Validated on import** (via `next.config.ts`), so a missing/malformed value **fails the build**. `emptyStringAsUndefined` lets optional integrations fall back cleanly.
- **`SKIP_ENV_VALIDATION=1`** is set only at the Docker build stage (real env is injected at runtime), so no secrets are baked into image layers.

Standalone scripts (`migrate.ts`, `seed.ts`, `stripe-reconcile.ts`) deliberately read `process.env` directly via `dotenv` rather than importing `@/env`, since the full server schema is irrelevant to a migration and would force unrelated vars to be present.

---

## Deployment topology

```
                         ┌──────────────────────────────────────────────┐
                         │  Edge: src/proxy.ts                           │
   Request ─────────────►│  • optimistic cookie check → redirect         │
                         │    (/dashboard,/settings,/billing | /login..) │
                         │  • generate nonce, set x-nonce request header │
                         │  • emit CSP + security headers (HSTS in prod) │
                         └───────────────┬──────────────────────────────┘
                                         │  (matcher excludes /api, _next, static)
                                         ▼
              ┌───────────────────── Node.js server ──────────────────────┐
              │  RSC pages (Server Components, fetch + requireSession)     │
              │  Server Actions (checkout, portal, account mutations)     │
              │  Route handlers:                                          │
              │    /api/auth/[...all]      (Better Auth)                  │
              │    /api/webhooks/stripe    (runtime: nodejs, raw body)    │
              │    /api/health             (DB-free liveness probe)       │
              └───────┬───────────────┬───────────────┬──────────────────┘
                      │               │               │
                 Postgres 18      Stripe API       Resend
              (pooled at runtime, (source of      (transactional
               direct for          truth for       email)
               migrate/seed)       money)
```

- **Vercel:** `runtime = "nodejs"` on the webhook + auth handlers is honored automatically; use pooled `DATABASE_URL` for the app and direct `DATABASE_URL_UNPOOLED` for the migrate step. Add a Dashboard webhook → `/api/webhooks/stripe`.
- **Self-host (Docker):** `output: "standalone"` yields a minimal server; `pnpm docker:prod` brings up the production compose stack; run `pnpm db:migrate` as a one-shot release step; front it with a TLS-terminating reverse proxy. `/api/health` feeds the orchestrator's health check.
- **Postgres 18 volume:** mount the parent `/var/lib/postgresql` (v18 uses a major-version subdirectory); the local DB binds to `127.0.0.1` only.

See [SECURITY.md](../SECURITY.md) for the per-release security audit that backs all of the above.

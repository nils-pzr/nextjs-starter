# syntax=docker/dockerfile:1
# check=skip=SecretsUsedInArgOrEnv
# (The builder stage sets a few auth/Stripe ENV vars to THROWAWAY build-time
#  placeholders so module-load client construction doesn't crash `next build`.
#  They are not real secrets and never reach the runner image — so we skip the
#  SecretsUsedInArgOrEnv check, which would otherwise false-positive on them.)

# ──────────────────────────────────────────────────────────────────────────
#  Multi-stage production image for the Next.js SaaS starter.
#
#  next.config.ts sets `output: "standalone"`, so `next build` emits a
#  self-contained server at `.next/standalone` that bundles only the
#  node_modules it actually needs. The final `runner` stage copies just that
#  output (plus static assets + public/), never the full builder node_modules,
#  keeping the image small and the attack surface minimal.
#
#  Requires BuildKit (the `# syntax` directive + `--mount=type=cache` below).
#  Build:  docker build -t nextjs-saas-starter:latest .
# ──────────────────────────────────────────────────────────────────────────

# ─── base ──────────────────────────────────────────────────────────────────
# Pinned Alpine Node. `libc6-compat` provides the glibc shim some native deps
# (and Next's SWC binary) expect on musl. corepack ships the pnpm pinned in
# package.json's `packageManager` field.
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable
WORKDIR /app

# ─── deps ──────────────────────────────────────────────────────────────────
# Install dependencies in isolation so this layer caches independently of source
# changes. `--frozen-lockfile` guarantees the lockfile is authoritative. The
# cache mount keeps the pnpm content-addressable store warm across builds.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ─── builder ───────────────────────────────────────────────────────────────
# Build the standalone server. Real secrets aren't present at build time, so
# SKIP_ENV_VALIDATION=1 tells src/env.ts to skip the t3-env schema validation.
#
# `next build` still IMPORTS the route modules to collect page data, which
# constructs the Better Auth and Stripe clients at module load — and those
# constructors throw on an undefined/default secret. So we provide THROWAWAY
# build-time placeholders. They live ONLY in this builder stage (the lean runner
# stage below does not inherit them); real values are injected at runtime.
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
ENV SKIP_ENV_VALIDATION=1
ENV BETTER_AUTH_SECRET="build_time_placeholder_secret_min_32_chars_unused"
ENV BETTER_AUTH_URL="http://localhost:3000"
ENV NEXT_PUBLIC_APP_URL="http://localhost:3000"
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV STRIPE_SECRET_KEY="sk_test_build_time_placeholder"
ENV STRIPE_WEBHOOK_SECRET="whsec_build_time_placeholder"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# ─── runner ────────────────────────────────────────────────────────────────
# Minimal runtime: only the standalone output, hashed static assets, and the
# public dir. Runs as a non-root user. No pnpm, no source, no dev deps.
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# The standalone server listens on these — bind to all interfaces so the
# container's published/proxied port reaches it.
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Create an unprivileged user to run the server (defence in depth).
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# public/ is served as-is; the standalone bundle does not include it.
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# The standalone tree already contains a pruned node_modules + server.js.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# Hashed client assets live outside the standalone bundle — copy them in.
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

# Probe the unauthenticated /api/health route. node has no curl/wget guaranteed,
# so use a tiny inline fetch — exit non-zero on any non-2xx or network error.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# server.js is emitted at the root of the standalone output by `next build`.
CMD ["node", "server.js"]

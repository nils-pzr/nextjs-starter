# Contributing

Thanks for working on the Acme starter. This guide is intentionally short: get set up, follow the conventions, and run the gate before you push.

## Setup

```bash
corepack enable && pnpm install
pnpm db:up
cp .env.example .env          # set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:migrate && pnpm db:seed
pnpm dev
```

See the [README](./README.md) for the full quick start and environment-variable reference. The app boots without any third-party keys — emails log to the console and OAuth buttons stay hidden until you add credentials.

## Code style

- **Formatting is automated.** Prettier owns formatting (double quotes, semicolons, 2-space indent, trailing commas, 80-col print width, Tailwind class sorting). ESLint owns correctness. Don't hand-format; run the tools.
  ```bash
  pnpm format          # write
  pnpm format:check    # verify (CI)
  pnpm lint            # eslint .
  pnpm lint:fix        # eslint --fix
  ```
- **TypeScript is strict** (`noUncheckedIndexedAccess` on). Type things properly — no unjustified `any`, no non-null `!` to paper over a real `undefined`.
- **Imports** use the `@/*` alias (`@/lib/...`, `@/components/...`), never long relative chains.
- **Semantic Tailwind tokens only** in UI: `bg-background`, `text-foreground`, `text-muted-foreground`, `border`, etc. No hardcoded hex/`gray-500` — they break dark mode.

## Component taxonomy (two tiers)

The `components/` directory has two distinct tiers; keep them separate.

| Tier               | Path                 | Rule                                                                                                                                                                                    |
| ------------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UI primitives**  | `src/components/ui/` | shadcn-generated, presentational, reusable. **No app logic, no data fetching, no imports from `@/lib/auth`, `@/lib/billing`, or `@/db`.** A button doesn't know what a subscription is. |
| **App components** | `src/components/`    | Product-specific composition. May call server actions, read session, compose UI primitives. This is where app logic lives.                                                              |

**Do not put app logic in `components/ui`.** If a primitive starts importing from `@/lib/*`, it belongs in `src/components/` instead. Add new shadcn primitives with `pnpm dlx shadcn@latest add <component>`.

## Server-by-default rule

- Components are **Server Components by default.** Add `"use client"` only to leaf interactive components — forms, toggles, dropdowns, buttons that call server actions.
- **Pages fetch data on the server** and pass serializable props down. Don't fetch in client components when a parent server component can.
- Server-only modules (`@/db`, `@/lib/auth/auth`, `@/lib/billing/*` server reads, `@/lib/email`) start with `import "server-only"`. Never import them from a client component — use `@/lib/auth/auth-client` and `@/lib/auth/server-session` instead.
- **Route protection lives in `src/proxy.ts`** (Next 16's edge entrypoint — there is no `middleware.ts`). It is an optimistic redirect only; the authoritative check is `requireSession()` in a Server Component.

## Forms

Use the shadcn `<Form>` stack: `react-hook-form` + `@hookform/resolvers/zod` with a Zod schema in `src/lib/validations/<domain>.ts` (the shared schema modules — e.g. `auth.ts`, `settings.ts`), composed with `Form` / `FormField` / `FormItem` / `FormLabel` / `FormControl` / `FormMessage`. This gives you accessible labels, error wiring, and focus management for free. Validate server-side too — the client schema is UX, not a security boundary.

## Commits & branches

- **Branch** off the default branch: `feat/…`, `fix/…`, `docs/…`, `chore/…`.
- **Commit messages** in the imperative mood, ideally [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`). Keep them scoped and reviewable.
- Don't commit secrets — `.env*` is gitignored (only `.env.example` is tracked). Don't commit generated migrations without reviewing the SQL.

## Run the gate

Everything must be green before you open a PR:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

If you changed the schema, also commit the generated migration:

```bash
pnpm db:generate     # review the SQL in drizzle/, then commit it
```

## Security

Security-sensitive changes (auth, billing, the webhook, env, headers) should be walked against [`SECURITY.md`](./SECURITY.md) before merge. P0 items there are release blockers.

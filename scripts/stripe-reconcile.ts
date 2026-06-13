import "dotenv/config";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import Stripe from "stripe";

import * as schema from "../src/db/schema";
import { planFromPriceId, type PlanId } from "../src/lib/billing/plans";

/**
 * Stripe ↔ DB reconciliation — invoked via `pnpm stripe:reconcile` (tsx).
 *
 * Webhooks are the primary sync mechanism, but deliveries can be missed
 * (downtime, a dropped event, a manual change in the Stripe dashboard). This
 * script walks every user that has a Stripe customer, fetches their live
 * subscriptions from Stripe (the source of truth) and repairs any drift in the
 * DB-cached `subscriptions` table.
 *
 * It is a standalone Node script: it reads `process.env` directly (like the
 * seed/migrate scripts) and builds its own DB + Stripe clients rather than
 * importing the `server-only` runtime modules.
 *
 * Usage:
 *   pnpm stripe:reconcile          # repair drift
 *   DRY_RUN=true pnpm stripe:reconcile   # report drift without writing
 */

const connectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const stripeKey = process.env.STRIPE_SECRET_KEY;
const dryRun = process.env.DRY_RUN === "true";

if (!connectionString) {
  console.error("✗ DATABASE_URL (or DATABASE_URL_UNPOOLED) must be set.");
  process.exit(1);
}
if (!stripeKey) {
  console.error("✗ STRIPE_SECRET_KEY must be set.");
  process.exit(1);
}

const sql = postgres(connectionString, { max: 1 });
const db = drizzle(sql, { schema });
const stripe = new Stripe(stripeKey, {
  apiVersion: "2026-05-27.dahlia",
  typescript: true,
  appInfo: { name: "nextjs-saas-starter/reconcile" },
});

/** First subscription item's `current_period_end` (dahlia API) as a Date. */
function currentPeriodEnd(sub: Stripe.Subscription): Date {
  const item = sub.items.data[0];
  const epochSeconds =
    item?.current_period_end ?? Math.floor(Date.now() / 1000);
  return new Date(epochSeconds * 1000);
}

function priceIdFromSubscription(sub: Stripe.Subscription): string | null {
  return sub.items.data[0]?.price.id ?? null;
}

/** Pick the subscription that should drive the user's plan (most recent live). */
function selectActiveSubscription(
  subs: Stripe.Subscription[],
): Stripe.Subscription | null {
  const live = subs.filter((s) =>
    ["active", "trialing", "past_due"].includes(s.status),
  );
  const pool = live.length > 0 ? live : subs;
  return pool.sort((a, b) => b.created - a.created)[0] ?? null;
}

async function reconcile(): Promise<void> {
  const users = await db.query.user.findMany({
    columns: { id: true, stripeCustomerId: true },
  });
  const withCustomer = users.filter(
    (u): u is { id: string; stripeCustomerId: string } =>
      u.stripeCustomerId !== null,
  );

  console.info(
    `Reconciling ${withCustomer.length} customer(s)${dryRun ? " (DRY RUN)" : ""}…`,
  );

  let repaired = 0;
  let removed = 0;

  for (const user of withCustomer) {
    const list = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "all",
      limit: 100,
    });

    const active = selectActiveSubscription(list.data);
    const priceId = active ? priceIdFromSubscription(active) : null;
    const mapped = priceId ? planFromPriceId(priceId) : null;

    if (!active || !priceId || !mapped) {
      // No usable subscription in Stripe → ensure no cached row.
      const existing = await db.query.subscriptions.findFirst({
        where: eq(schema.subscriptions.userId, user.id),
        columns: { userId: true },
      });
      if (existing) {
        console.info(`  ${user.id}: stale row, removing (no live Stripe sub)`);
        if (!dryRun) {
          await db
            .delete(schema.subscriptions)
            .where(eq(schema.subscriptions.userId, user.id));
        }
        removed += 1;
      }
      continue;
    }

    const plan: PlanId = mapped.plan;
    const values = {
      userId: user.id,
      stripeCustomerId: user.stripeCustomerId,
      stripeSubscriptionId: active.id,
      stripePriceId: priceId,
      plan,
      interval: mapped.interval,
      status: active.status,
      currentPeriodEnd: currentPeriodEnd(active),
      cancelAtPeriodEnd: active.cancel_at_period_end,
    } satisfies typeof schema.subscriptions.$inferInsert;

    console.info(
      `  ${user.id}: ${plan}/${mapped.interval} (${active.status}) → upsert`,
    );
    if (!dryRun) {
      await db
        .insert(schema.subscriptions)
        .values(values)
        .onConflictDoUpdate({
          target: schema.subscriptions.userId,
          set: {
            stripeCustomerId: values.stripeCustomerId,
            stripeSubscriptionId: values.stripeSubscriptionId,
            stripePriceId: values.stripePriceId,
            plan: values.plan,
            interval: values.interval,
            status: values.status,
            currentPeriodEnd: values.currentPeriodEnd,
            cancelAtPeriodEnd: values.cancelAtPeriodEnd,
          },
        });
    }
    repaired += 1;
  }

  console.info(
    `✓ Done. ${repaired} upserted, ${removed} removed${dryRun ? " (no writes — DRY RUN)" : ""}.`,
  );
}

reconcile()
  .catch((cause) => {
    console.error("✗ Reconcile failed:", cause);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end();
  });

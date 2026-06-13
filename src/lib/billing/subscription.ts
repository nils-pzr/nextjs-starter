import "server-only";

import { eq } from "drizzle-orm";
import type Stripe from "stripe";

import { db, schema } from "@/db";
import type { Subscription, SubscriptionStatus } from "@/db/types";
import { logger } from "@/lib/logger";

import { planFromPriceId } from "./plans";
import { stripe } from "./stripe";

/** Narrow a raw Stripe status string to our DB enum (guards future statuses). */
function isSubscriptionStatus(value: string): value is SubscriptionStatus {
  return (schema.subscriptionStatus.enumValues as readonly string[]).includes(
    value,
  );
}

/**
 * Read the DB-cached subscription row for a user, or `null` for free-tier
 * users (who have no row). This is a single indexed lookup on the primary key.
 */
export async function getSubscriptionForUser(
  userId: string,
): Promise<Subscription | null> {
  const row = await db.query.subscriptions.findFirst({
    where: eq(schema.subscriptions.userId, userId),
  });
  return row ?? null;
}

/**
 * Resolve the application `userId` that owns a Stripe subscription.
 *
 * Prefers the `userId` we stamp into `subscription_data.metadata` at checkout
 * (cheap, no I/O). Falls back to looking the user up by `stripeCustomerId` when
 * the subscription was created outside our checkout flow (e.g. via the Stripe
 * dashboard or an imported subscription).
 */
async function resolveUserId(sub: Stripe.Subscription): Promise<string | null> {
  const fromMetadata = sub.metadata?.userId;
  if (fromMetadata) {
    return fromMetadata;
  }

  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  const owner = await db.query.user.findFirst({
    where: eq(schema.user.stripeCustomerId, customerId),
    columns: { id: true },
  });

  return owner?.id ?? null;
}

/**
 * Pull the active Price id off a subscription.
 *
 * In the `dahlia` API a subscription carries one or more items, each with its
 * own price. This single-subscription SaaS only ever sells one item, so we read
 * the price from the first item.
 */
function priceIdFromSubscription(sub: Stripe.Subscription): string | null {
  const item = sub.items.data[0];
  if (!item) {
    return null;
  }
  return item.price.id;
}

/**
 * Read the current-period-end as a `Date`.
 *
 * IMPORTANT (Stripe `dahlia` / SDK 22): `current_period_end` was removed from
 * the top-level Subscription object and now lives on each SubscriptionItem.
 * We take the first item's value (single-item subscriptions). Falls back to
 * `now` only if items are unexpectedly empty so the column stays non-null.
 */
function currentPeriodEnd(sub: Stripe.Subscription): Date {
  const item = sub.items.data[0];
  const epochSeconds = item?.current_period_end;
  return new Date((epochSeconds ?? Math.floor(Date.now() / 1000)) * 1000);
}

/**
 * Upsert the DB-cached projection of a Stripe subscription.
 *
 * Idempotent and full-state: every call writes the complete current state from
 * Stripe, so out-of-order or duplicated webhook deliveries converge to the same
 * row. Conflicts on the primary key (`userId`) update in place.
 *
 * Returns the resolved `userId` (or `null` if the owner could not be resolved
 * and the write was skipped) so callers can fire side effects (emails).
 */
export async function upsertFromStripeSubscription(
  sub: Stripe.Subscription,
): Promise<string | null> {
  const userId = await resolveUserId(sub);
  if (!userId) {
    return null;
  }

  const priceId = priceIdFromSubscription(sub);
  const mapped = priceId ? planFromPriceId(priceId) : null;

  // Unknown / unconfigured price — we can't classify the plan, so don't cache a
  // garbage row. Treat it as free (no row) rather than guessing.
  if (!priceId || !mapped) {
    await db
      .delete(schema.subscriptions)
      .where(eq(schema.subscriptions.userId, userId));
    return userId;
  }

  // Guard against a status our enum can't represent (e.g. a future Stripe
  // status). Skip the write rather than crashing the INSERT; gating then falls
  // back to the last-known row / free.
  if (!isSubscriptionStatus(sub.status)) {
    logger.warn(
      { subscriptionId: sub.id, status: sub.status },
      "unknown Stripe subscription status; skipping cache write",
    );
    return userId;
  }

  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  const values = {
    userId,
    stripeCustomerId: customerId,
    stripeSubscriptionId: sub.id,
    stripePriceId: priceId,
    plan: mapped.plan,
    interval: mapped.interval,
    status: sub.status,
    currentPeriodEnd: currentPeriodEnd(sub),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  } satisfies typeof schema.subscriptions.$inferInsert;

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

  return userId;
}

/**
 * Re-fetch a subscription from Stripe (source of truth) and re-cache it. Used
 * by webhook handlers (invoice/checkout events carry only an id) and the
 * reconcile script. Returns the resolved `userId` like the upsert.
 */
export async function syncSubscription(
  subscriptionId: string,
): Promise<string | null> {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  return upsertFromStripeSubscription(sub);
}

/**
 * Remove the cached row for a deleted/ended subscription. The user's effective
 * plan then falls back to free. Returns the owning `userId` if one was found.
 */
export async function deleteSubscription(
  sub: Stripe.Subscription,
): Promise<string | null> {
  const userId = await resolveUserId(sub);
  if (!userId) {
    return null;
  }

  await db
    .delete(schema.subscriptions)
    .where(eq(schema.subscriptions.userId, userId));

  return userId;
}

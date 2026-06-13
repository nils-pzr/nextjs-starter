import "server-only";

import { eq } from "drizzle-orm";
import type Stripe from "stripe";

import { db, schema } from "@/db";
import { sendBillingNotificationEmail } from "@/lib/email";
import { logger } from "@/lib/logger";

import { PLANS } from "./plans";
import { deleteSubscription, syncSubscription } from "./subscription";

/**
 * The Stripe event types we act on. Anything else is acknowledged (200) and
 * ignored — Stripe sends many event types we don't care about, and replying
 * 200 stops it retrying them.
 */
const HANDLED_EVENT_TYPES = new Set<Stripe.Event.Type>([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);

/**
 * Process a verified Stripe webhook event.
 *
 * Contract:
 *   - Idempotent AND concurrency-safe: we CLAIM the event via a unique insert
 *     before doing any work, so two overlapping deliveries of the same event.id
 *     (Stripe retries can overlap the original) can't both dispatch.
 *   - On handler failure we release the claim and rethrow, so the route returns
 *     500 and Stripe's retry can re-run the event.
 *   - Side-effect emails are best-effort and never throw.
 *   - Every handler write is full-state, so out-of-order deliveries converge.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  if (!HANDLED_EVENT_TYPES.has(event.type)) {
    return;
  }

  // Atomic claim: only one concurrent delivery of this event.id wins the insert;
  // the others get an empty `returning` and bail. This makes dedup safe under
  // concurrent retries, not just sequential redeliveries.
  const claimed = await db
    .insert(schema.processedWebhookEvents)
    .values({ id: event.id, type: event.type })
    .onConflictDoNothing()
    .returning({ id: schema.processedWebhookEvents.id });

  if (claimed.length === 0) {
    logger.debug(
      { eventId: event.id, type: event.type },
      "stripe event already processed",
    );
    return;
  }

  try {
    await dispatch(event);
  } catch (cause) {
    // Release the claim so Stripe's retry can re-process this event.
    await db
      .delete(schema.processedWebhookEvents)
      .where(eq(schema.processedWebhookEvents.id, event.id));
    throw cause;
  }
}

async function dispatch(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const subscriptionId = subscriptionIdFromSession(session);
      if (subscriptionId) {
        // Sync only — the `customer.subscription.*` events own the email, so a
        // single checkout (which fires both events) doesn't double-notify.
        await syncSubscription(subscriptionId);
      }
      return;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated": {
      // Re-fetch from Stripe (source of truth) rather than projecting the
      // event's embedded snapshot, so an out-of-order/older delivery can't
      // overwrite newer state. syncSubscription retrieves + upserts.
      const userId = await syncSubscription(event.data.object.id);
      await notifySubscriptionUpdated(userId);
      return;
    }

    case "customer.subscription.deleted": {
      const userId = await deleteSubscription(event.data.object);
      await notifySubscriptionCanceled(userId, event.data.object);
      return;
    }

    case "invoice.paid":
    case "invoice.payment_failed": {
      const subscriptionId = subscriptionIdFromInvoice(event.data.object);
      if (subscriptionId) {
        // Re-sync to capture the new status / period end from the charge.
        await syncSubscription(subscriptionId);
      }
      return;
    }

    default:
      return;
  }
}

/**
 * Extract the subscription id from a completed Checkout session.
 * `subscription` is `string | Subscription | null` depending on expansion.
 */
function subscriptionIdFromSession(
  session: Stripe.Checkout.Session,
): string | null {
  const sub = session.subscription;
  if (!sub) {
    return null;
  }
  return typeof sub === "string" ? sub : sub.id;
}

/**
 * Extract the subscription id from an invoice.
 *
 * In the `dahlia` API the link moved off `invoice.subscription` onto
 * `invoice.parent.subscription_details.subscription` (`string | Subscription`).
 * We read it defensively from the typed parent.
 */
function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const details = invoice.parent?.subscription_details;
  const sub = details?.subscription;
  if (!sub) {
    return null;
  }
  return typeof sub === "string" ? sub : sub.id;
}

/**
 * Look up the user's email/name for billing notifications. Returns `null` when
 * the user can't be resolved (caller then skips the email).
 */
async function recipientFor(
  userId: string | null,
): Promise<{ email: string; name: string } | null> {
  if (!userId) {
    return null;
  }
  const user = await db.query.user.findFirst({
    where: eq(schema.user.id, userId),
    columns: { email: true, name: true },
  });
  return user ? { email: user.email, name: user.name } : null;
}

/**
 * Best-effort "subscription updated" email. Never throws.
 *
 * Only sends once the cached subscription is actually LIVE (active/trialing) —
 * this skips the transient `incomplete` state during the checkout→active
 * handshake (premature "your plan changed" email). A deterministic idempotency
 * key dedupes the same logical state across the multiple events a single
 * checkout emits and across Stripe retries.
 */
async function notifySubscriptionUpdated(userId: string | null): Promise<void> {
  try {
    if (!userId) {
      return;
    }
    const recipient = await recipientFor(userId);
    if (!recipient) {
      return;
    }

    const sub = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.userId, userId),
      columns: {
        plan: true,
        currentPeriodEnd: true,
        status: true,
        stripeSubscriptionId: true,
      },
    });
    if (!sub) {
      return;
    }

    // Don't email until the subscription is live (skips the incomplete state).
    if (sub.status !== "active" && sub.status !== "trialing") {
      return;
    }

    const planName = PLANS[sub.plan as keyof typeof PLANS]?.name ?? sub.plan;
    const periodEndEpoch = Math.floor(sub.currentPeriodEnd.getTime() / 1000);

    await sendBillingNotificationEmail({
      to: recipient.email,
      name: recipient.name,
      event: {
        kind: "subscription_updated",
        plan: planName,
        renewsAt: sub.currentPeriodEnd.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
      idempotencyKey: `billing-updated:${userId}:${sub.stripeSubscriptionId}:${sub.status}:${periodEndEpoch}`,
    });
  } catch (cause) {
    logger.warn(
      { err: cause, userId },
      "failed to send subscription-updated email",
    );
  }
}

/** Best-effort "subscription canceled" email. Never throws. */
async function notifySubscriptionCanceled(
  userId: string | null,
  sub: Stripe.Subscription,
): Promise<void> {
  try {
    const recipient = await recipientFor(userId);
    if (!recipient) {
      return;
    }

    const endsAt = endDateFromSubscription(sub).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    await sendBillingNotificationEmail({
      to: recipient.email,
      name: recipient.name,
      event: { kind: "subscription_canceled", endsAt },
    });
  } catch (cause) {
    logger.warn(
      { err: cause, userId },
      "failed to send subscription-canceled email",
    );
  }
}

/**
 * Best-effort end date for a canceled subscription. `current_period_end` lives
 * on the first subscription item in the `dahlia` API; fall back to now.
 */
function endDateFromSubscription(sub: Stripe.Subscription): Date {
  const item = sub.items.data[0];
  const epochSeconds = item?.current_period_end;
  return new Date((epochSeconds ?? Math.floor(Date.now() / 1000)) * 1000);
}

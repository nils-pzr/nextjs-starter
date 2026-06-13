import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { db, schema } from "@/db";

import { stripe } from "./stripe";

/** Minimal user shape needed to provision a Stripe customer. */
export interface EnsureCustomerInput {
  id: string;
  email: string;
  name?: string | null;
}

/**
 * Return the user's Stripe customer id, creating the customer on first use.
 *
 * The Stripe API call happens OUTSIDE any DB transaction, so we never hold a
 * pooled connection across the network round-trip (which under load could
 * starve the pool). Concurrency is handled by two mechanisms instead:
 *
 *   1. The Stripe create is keyed by `customer-create-${userId}`, so two
 *      concurrent first-time calls return the SAME customer, never a duplicate.
 *   2. The id is persisted with a conditional update (`WHERE stripeCustomerId
 *      IS NULL`); if a concurrent call already wrote one, we read back and
 *      return the winning value (also guarded by the column's UNIQUE constraint).
 */
export async function ensureStripeCustomer(
  user: EnsureCustomerInput,
): Promise<string> {
  // Fast path: already provisioned.
  const existing = await db.query.user.findFirst({
    where: eq(schema.user.id, user.id),
    columns: { stripeCustomerId: true },
  });
  if (existing?.stripeCustomerId) {
    return existing.stripeCustomerId;
  }

  const customer = await stripe.customers.create(
    {
      email: user.email,
      name: user.name ?? undefined,
      metadata: { userId: user.id },
    },
    { idempotencyKey: `customer-create-${user.id}` },
  );

  // Only write if no id has been set since our read (a concurrent caller may
  // have won). RETURNING tells us whether our write took effect.
  const updated = await db
    .update(schema.user)
    .set({ stripeCustomerId: customer.id })
    .where(
      and(eq(schema.user.id, user.id), isNull(schema.user.stripeCustomerId)),
    )
    .returning({ stripeCustomerId: schema.user.stripeCustomerId });

  const written = updated[0]?.stripeCustomerId;
  if (written) {
    return written;
  }

  // A concurrent call already wrote an id — read it back.
  const row = await db.query.user.findFirst({
    where: eq(schema.user.id, user.id),
    columns: { stripeCustomerId: true },
  });
  return row?.stripeCustomerId ?? customer.id;
}

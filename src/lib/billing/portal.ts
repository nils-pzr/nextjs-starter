"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db, schema } from "@/db";
import { env } from "@/env";
import { requireSession } from "@/lib/auth/server-session";
import { limiters } from "@/lib/ratelimit";

import { ensureStripeCustomer } from "./customer";
import { stripe } from "./stripe";

/**
 * Open the Stripe Billing Portal for the current user and redirect to it.
 *
 * The portal lets users manage payment methods, view invoices and cancel or
 * switch plans — Stripe handles the UI and emits webhooks we project back into
 * the DB. We reuse the user's existing Stripe customer when present, otherwise
 * provision one on the fly (e.g. a user who reached the portal without ever
 * completing checkout).
 */
export async function createPortalSession(): Promise<never> {
  const { user } = await requireSession();

  const { success } = await limiters.billing.limit(user.id);
  if (!success) {
    throw new Error(
      "Too many billing requests. Please wait a moment and try again.",
    );
  }

  const record = await db.query.user.findFirst({
    where: eq(schema.user.id, user.id),
    columns: { stripeCustomerId: true },
  });

  const customer =
    record?.stripeCustomerId ??
    (await ensureStripeCustomer({
      id: user.id,
      email: user.email,
      name: user.name,
    }));

  const session = await stripe.billingPortal.sessions.create({
    customer,
    return_url: `${env.NEXT_PUBLIC_APP_URL}/billing`,
  });

  redirect(session.url);
}

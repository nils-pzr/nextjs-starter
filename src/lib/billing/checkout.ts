"use server";

import { redirect } from "next/navigation";

import { env } from "@/env";
import { requireSession } from "@/lib/auth/server-session";
import { limiters } from "@/lib/ratelimit";

import { ensureStripeCustomer } from "./customer";
import { type BillingInterval, type PlanId, priceIdFor } from "./plans";
import { stripe } from "./stripe";

/**
 * Start a Stripe Checkout session for a paid plan and redirect the user to it.
 *
 * Server action — call from a `<form action={...}>` or a client handler. It:
 *   1. requires an authenticated session,
 *   2. rejects the free plan (nothing to charge),
 *   3. resolves the Stripe Price id (throws if the plan/interval isn't
 *      configured in env),
 *   4. ensures the user has a Stripe customer,
 *   5. creates a subscription-mode Checkout session and redirects to it.
 *
 * `userId` is stamped into both the session and the resulting subscription's
 * metadata so the webhook can map the subscription back to the user.
 */
export async function createCheckoutSession(
  plan: PlanId,
  interval: BillingInterval,
): Promise<never> {
  if (plan === "free") {
    throw new Error("Cannot start checkout for the free plan.");
  }

  const { user } = await requireSession();

  const { success } = await limiters.billing.limit(user.id);
  if (!success) {
    throw new Error(
      "Too many billing requests. Please wait a moment and try again.",
    );
  }

  const price = priceIdFor(plan, interval);
  if (!price) {
    throw new Error(
      `No Stripe price configured for plan "${plan}" (${interval}).`,
    );
  }

  const customer = await ensureStripeCustomer({
    id: user.id,
    email: user.email,
    name: user.name,
  });

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price, quantity: 1 }],
    success_url: `${env.NEXT_PUBLIC_APP_URL}/billing?checkout=success`,
    cancel_url: `${env.NEXT_PUBLIC_APP_URL}/billing?checkout=cancelled`,
    allow_promotion_codes: true,
    subscription_data: { metadata: { userId: user.id } },
    metadata: { userId: user.id },
  });

  // Stripe always returns a url for hosted Checkout sessions.
  redirect(session.url!);
}

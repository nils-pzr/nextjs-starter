import { type NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";

import { env } from "@/env";
import { handleStripeEvent } from "@/lib/billing/events";
import { stripe } from "@/lib/billing/stripe";
import { logger } from "@/lib/logger";

/**
 * Stripe webhook receiver.
 *
 * - `runtime = "nodejs"`: signature verification needs the Node crypto APIs and
 *   the raw request body; the Edge runtime can't be used here.
 * - `dynamic = "force-dynamic"`: never cache or statically optimise — every
 *   request is a unique, signed event.
 *
 * LOAD-BEARING: the raw body must be read with `req.text()` BEFORE any parsing.
 * Calling `req.json()` first would consume/normalise the body and break the
 * HMAC signature check, letting forged events through. Verify, THEN parse.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Invalid webhook payload";
    logger.warn(
      { err: message },
      "stripe webhook signature verification failed",
    );
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    await handleStripeEvent(event);
  } catch (cause) {
    // Return 500 so Stripe retries with backoff — the handler is idempotent, so
    // a retry after a transient failure (e.g. a DB blip) is safe.
    logger.error(
      { err: cause, eventId: event.id, type: event.type },
      "stripe webhook handler failed",
    );
    return NextResponse.json({ error: "Handler error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

import "server-only";

import Stripe from "stripe";

import { env } from "@/env";

/**
 * Shared Stripe API client.
 *
 * - `apiVersion` is pinned to the version the installed SDK (`stripe@22`) was
 *   generated against — `2026-05-27.dahlia`. Pinning means a server-side SDK
 *   bump never silently changes response shapes under us.
 * - `appInfo` tags outbound requests so they're identifiable in Stripe's logs.
 *
 * Server-only: holds the secret key. Never import from client components.
 */
export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-05-27.dahlia",
  typescript: true,
  appInfo: { name: "nextjs-saas-starter" },
});

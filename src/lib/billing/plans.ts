import { env } from "@/env";

/**
 * Static billing-plan catalogue.
 *
 * This module is the single source of truth for what plans exist, what they
 * cost (for display) and what each unlocks. It is intentionally NOT marked
 * `server-only`: it reads Stripe price ids from `@/env` (server-only values),
 * so it can only be imported in server modules / RSC — but it ships no secrets
 * and no Stripe client, so server components are free to import it for display.
 *
 * Stripe remains the source of truth for *money*. The display prices below are
 * a convenience for marketing/pricing UI and must be kept in sync with the
 * amounts configured on the corresponding Stripe Prices.
 */

export const PLAN_IDS = ["free", "pro", "enterprise"] as const;

export type PlanId = (typeof PLAN_IDS)[number];

export type BillingInterval = "monthly" | "annual";

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  /**
   * Stripe Price ids per interval. `null` when the plan has no paid price
   * (free tier) or when the env var is unset for that interval (Stripe not
   * fully configured — checkout for that combination is then unavailable).
   */
  prices: {
    monthly: string | null;
    annual: string | null;
  };
  /** Display-only amount in whole currency units (USD), billed monthly. */
  monthlyPriceDisplay: number;
  /** Display-only amount in whole currency units (USD), billed per year. */
  annualPriceDisplay: number;
  /** Feature flags surfaced to gating + pricing UI. */
  features: Record<string, boolean>;
  /** Hard usage limits. `Infinity` means unlimited. */
  limits: {
    projects: number;
    seats: number;
    apiRequestsPerMonth: number;
  };
}

/**
 * Coerce an optional env value (which may be an empty string normalised to
 * `undefined` by the env layer) into a strict `string | null`.
 */
function priceOrNull(value: string | undefined): string | null {
  return value ?? null;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    description: "Everything you need to get started.",
    prices: {
      monthly: null,
      annual: null,
    },
    monthlyPriceDisplay: 0,
    annualPriceDisplay: 0,
    features: {
      apiAccess: false,
      prioritySupport: false,
      customDomains: false,
      sso: false,
    },
    limits: {
      projects: 1,
      seats: 1,
      apiRequestsPerMonth: 1_000,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    description: "For professionals shipping real products.",
    prices: {
      monthly: priceOrNull(env.STRIPE_PRICE_PRO_MONTHLY),
      annual: priceOrNull(env.STRIPE_PRICE_PRO_ANNUAL),
    },
    monthlyPriceDisplay: 20,
    annualPriceDisplay: 200,
    features: {
      apiAccess: true,
      prioritySupport: false,
      customDomains: true,
      sso: false,
    },
    limits: {
      projects: 25,
      seats: 1,
      apiRequestsPerMonth: 100_000,
    },
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    description: "Advanced controls, support and scale.",
    prices: {
      monthly: priceOrNull(env.STRIPE_PRICE_ENTERPRISE_MONTHLY),
      annual: priceOrNull(env.STRIPE_PRICE_ENTERPRISE_ANNUAL),
    },
    monthlyPriceDisplay: 100,
    annualPriceDisplay: 1_000,
    features: {
      apiAccess: true,
      prioritySupport: true,
      customDomains: true,
      sso: true,
    },
    limits: {
      projects: Number.POSITIVE_INFINITY,
      seats: 1,
      apiRequestsPerMonth: Number.POSITIVE_INFINITY,
    },
  },
};

/**
 * Resolve a Stripe Price id back to the `{ plan, interval }` it represents.
 *
 * Used by the subscription mapper to translate Stripe's `price` into the
 * DB-cached plan/interval columns. Returns `null` for the free tier or any
 * unknown/unconfigured price id.
 */
export function planFromPriceId(
  priceId: string,
): { plan: PlanId; interval: BillingInterval } | null {
  for (const plan of PLAN_IDS) {
    const { prices } = PLANS[plan];
    if (prices.monthly && prices.monthly === priceId) {
      return { plan, interval: "monthly" };
    }
    if (prices.annual && prices.annual === priceId) {
      return { plan, interval: "annual" };
    }
  }
  return null;
}

/**
 * Resolve the Stripe Price id for a `{ plan, interval }` pair, or `null` when
 * the plan has no paid price (free) or the price is not configured in env.
 */
export function priceIdFor(
  plan: PlanId,
  interval: BillingInterval,
): string | null {
  return PLANS[plan].prices[interval];
}

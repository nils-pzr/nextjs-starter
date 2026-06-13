import { describe, expect, it } from "vitest";

import {
  PLAN_IDS,
  PLANS,
  planFromPriceId,
  priceIdFor,
} from "@/lib/billing/plans";

/**
 * Pure unit tests for the billing-plan catalogue. No DB, no Stripe, no network.
 * Price ids resolve from the dummy `STRIPE_PRICE_*` env values set in
 * `test/setup.ts` (e.g. `price_pro_monthly`).
 */

describe("priceIdFor", () => {
  it("returns the configured Stripe price id for paid plan + interval pairs", () => {
    expect(priceIdFor("pro", "monthly")).toBe("price_pro_monthly");
    expect(priceIdFor("pro", "annual")).toBe("price_pro_annual");
    expect(priceIdFor("enterprise", "monthly")).toBe(
      "price_enterprise_monthly",
    );
    expect(priceIdFor("enterprise", "annual")).toBe("price_enterprise_annual");
  });

  it("returns null for the free tier (no paid price)", () => {
    expect(priceIdFor("free", "monthly")).toBeNull();
    expect(priceIdFor("free", "annual")).toBeNull();
  });
});

describe("planFromPriceId", () => {
  it("maps a known price id back to its plan + interval", () => {
    expect(planFromPriceId("price_pro_monthly")).toEqual({
      plan: "pro",
      interval: "monthly",
    });
    expect(planFromPriceId("price_enterprise_annual")).toEqual({
      plan: "enterprise",
      interval: "annual",
    });
  });

  it("returns null for an unknown / unconfigured price id", () => {
    expect(planFromPriceId("price_does_not_exist")).toBeNull();
    expect(planFromPriceId("")).toBeNull();
  });

  it("round-trips with priceIdFor for every configured plan + interval", () => {
    for (const plan of PLAN_IDS) {
      for (const interval of ["monthly", "annual"] as const) {
        const priceId = priceIdFor(plan, interval);
        if (priceId === null) {
          continue;
        }
        expect(planFromPriceId(priceId)).toEqual({ plan, interval });
      }
    }
  });
});

describe("PLANS catalogue invariants", () => {
  it("exposes exactly the three known plan ids", () => {
    expect(PLAN_IDS).toEqual(["free", "pro", "enterprise"]);
    expect(Object.keys(PLANS).sort()).toEqual(
      ["enterprise", "free", "pro"].sort(),
    );
  });

  it("treats the free plan as having no paid prices and zero display cost", () => {
    expect(PLANS.free.prices.monthly).toBeNull();
    expect(PLANS.free.prices.annual).toBeNull();
    expect(PLANS.free.monthlyPriceDisplay).toBe(0);
  });

  it("models enterprise as having unlimited projects", () => {
    expect(PLANS.enterprise.limits.projects).toBe(Number.POSITIVE_INFINITY);
  });
});

import type { ReactNode } from "react";

import { PlanCard } from "@/components/plan-card";
import {
  type BillingInterval,
  PLAN_IDS,
  PLANS,
  type PlanId,
} from "@/lib/billing/plans";

export interface PricingTableProps {
  /** Which interval's prices to display. Defaults to monthly. */
  interval?: BillingInterval;
  /** The viewer's current plan, marked with a "Current" badge. */
  currentPlanId?: PlanId;
  /**
   * Render the call-to-action for a given plan. Lets the caller swap a
   * marketing link (public pricing) for a checkout action (billing page)
   * without the table knowing about either. Falls back to no CTA when omitted.
   */
  ctaSlot?: (args: {
    plan: PlanId;
    interval: BillingInterval;
    isCurrent: boolean;
  }) => ReactNode;
}

/**
 * Renders the full plan catalogue as a responsive row of {@link PlanCard}s.
 *
 * Always driven by the {@link PLANS} catalogue — tiers are never hardcoded, so
 * adding a plan in `plans.ts` automatically surfaces it here. The middle paid
 * tier is highlighted as the recommended option.
 */
export function PricingTable({
  interval = "monthly",
  currentPlanId,
  ctaSlot,
}: PricingTableProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {PLAN_IDS.map((planId) => {
        const plan = PLANS[planId];
        const isCurrent = currentPlanId === planId;
        return (
          <PlanCard
            key={planId}
            plan={plan}
            interval={interval}
            highlighted={planId === "pro"}
            current={isCurrent}
            cta={ctaSlot?.({ plan: planId, interval, isCurrent }) ?? null}
          />
        );
      })}
    </div>
  );
}

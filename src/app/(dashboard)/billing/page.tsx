import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CurrentPlanCard } from "@/components/billing/current-plan-card";
import {
  type PlanView,
  PricingCards,
} from "@/components/billing/pricing-cards";
import { CheckoutResultToast } from "@/components/billing/checkout-result-toast";
import { getServerSession } from "@/lib/auth/server-session";
import { PLAN_IDS, PLANS } from "@/lib/billing/plans";
import { getUserPlan } from "@/lib/billing/gating";
import { getSubscriptionForUser } from "@/lib/billing/subscription";

export const metadata: Metadata = {
  title: "Billing — Acme",
};

const FEATURE_LABELS: Record<string, string> = {
  apiAccess: "API access",
  prioritySupport: "Priority support",
  customDomains: "Custom domains",
  sso: "Single sign-on (SSO)",
};

type CheckoutResult = "success" | "cancelled";

function isCheckoutResult(value: unknown): value is CheckoutResult {
  return value === "success" || value === "cancelled";
}

/**
 * Build the serializable plan list the client {@link PricingCards} renders.
 * Resolves feature labels and price availability server-side so the catalogue
 * (which reads server-only env) never crosses into the client bundle.
 */
function buildPlanViews(): PlanView[] {
  return PLAN_IDS.map((id) => {
    const plan = PLANS[id];
    const features: string[] = [];

    features.push(
      Number.isFinite(plan.limits.projects)
        ? `${plan.limits.projects.toLocaleString("en-US")} project${plan.limits.projects === 1 ? "" : "s"}`
        : "Unlimited projects",
    );
    features.push(
      Number.isFinite(plan.limits.apiRequestsPerMonth)
        ? `${plan.limits.apiRequestsPerMonth.toLocaleString("en-US")} API requests / month`
        : "Unlimited API requests",
    );
    for (const [key, enabled] of Object.entries(plan.features)) {
      if (enabled) {
        features.push(FEATURE_LABELS[key] ?? key);
      }
    }

    return {
      id,
      name: plan.name,
      description: plan.description,
      monthlyPriceDisplay: plan.monthlyPriceDisplay,
      annualPriceDisplay: plan.annualPriceDisplay,
      features,
      available: {
        monthly: plan.prices.monthly !== null,
        annual: plan.prices.annual !== null,
      },
    } satisfies PlanView;
  });
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const [subscription, currentPlanId, { checkout }] = await Promise.all([
    getSubscriptionForUser(session.user.id),
    getUserPlan(session.user.id),
    searchParams,
  ]);

  const checkoutResult = isCheckoutResult(checkout) ? checkout : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      {checkoutResult ? <CheckoutResultToast result={checkoutResult} /> : null}

      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Billing
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your plan, payment method and invoices.
        </p>
      </header>

      <CurrentPlanCard
        subscription={
          subscription
            ? {
                plan: subscription.plan,
                status: subscription.status,
                interval: subscription.interval,
                currentPeriodEnd: subscription.currentPeriodEnd,
                cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
              }
            : null
        }
      />

      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-semibold tracking-tight">
            Plans
          </h2>
          <p className="text-sm text-muted-foreground">
            Upgrade or change your plan at any time.
          </p>
        </div>
        <PricingCards plans={buildPlanViews()} currentPlanId={currentPlanId} />
      </section>
    </div>
  );
}

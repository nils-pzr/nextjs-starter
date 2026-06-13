import type { SubscriptionStatus } from "@/db/types";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { BillingStatusBadge } from "./billing-status-badge";
import { ManageBillingButton } from "./manage-billing-button";

/**
 * The serializable subset of a subscription this card needs. Passed down from
 * the billing page (which reads the full DB row); `null` means free tier.
 */
export interface CurrentSubscription {
  plan: string;
  status: SubscriptionStatus;
  interval: string;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
}

export interface CurrentPlanCardProps {
  subscription: CurrentSubscription | null;
}

const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  enterprise: "Enterprise",
};

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Summarises the viewer's current subscription: plan name, status, the
 * renewal/cancellation date and a manage-billing action. Renders a Free-tier
 * card with an upgrade hint when there is no subscription.
 */
export function CurrentPlanCard({ subscription }: CurrentPlanCardProps) {
  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Current plan</CardTitle>
          <CardDescription>
            You&apos;re on the Free plan. Upgrade for more projects, API access
            and priority support.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-2xl font-semibold">Free</span>
            <span className="text-sm text-muted-foreground">$0 / month</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const planName =
    PLAN_NAMES[subscription.plan] ?? titleCase(subscription.plan);
  const renews = dateFmt.format(subscription.currentPeriodEnd);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">Current plan</CardTitle>
          <BillingStatusBadge status={subscription.status} />
        </div>
        <CardDescription>
          Manage your subscription, payment method and invoices.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-heading text-2xl font-semibold">
            {planName}
          </span>
          <span className="text-sm text-muted-foreground">
            Billed {subscription.interval === "annual" ? "annually" : "monthly"}
          </span>
        </div>

        <Separator />

        <p className="text-sm text-muted-foreground">
          {subscription.cancelAtPeriodEnd ? (
            <>
              Your plan is set to cancel and access ends on{" "}
              <span className="font-medium text-foreground">{renews}</span>.
            </>
          ) : (
            <>
              Your plan renews on{" "}
              <span className="font-medium text-foreground">{renews}</span>.
            </>
          )}
        </p>

        <ManageBillingButton size="sm" />
      </CardContent>
    </Card>
  );
}

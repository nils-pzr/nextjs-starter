"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { createCheckoutSession } from "@/lib/billing/checkout";
import { createPortalSession } from "@/lib/billing/portal";
import { cn } from "@/lib/utils";

/**
 * Serializable view of a plan, derived server-side from the plan catalogue.
 *
 * The catalogue (`@/lib/billing/plans`) reads server-only env, so it can't be
 * imported here; the billing page resolves these fields and passes them down.
 */
export interface PlanView {
  id: "free" | "pro" | "enterprise";
  name: string;
  description: string;
  monthlyPriceDisplay: number;
  annualPriceDisplay: number;
  /** Human-readable included-feature labels. */
  features: string[];
  /** Whether a Stripe price id is configured for each interval. */
  available: {
    monthly: boolean;
    annual: boolean;
  };
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export interface PricingCardsProps {
  plans: PlanView[];
  /** The viewer's current effective plan. */
  currentPlanId: "free" | "pro" | "enterprise";
}

/**
 * Interactive upgrade / manage-billing surface for the billing page.
 *
 * Paid CTAs submit the {@link createCheckoutSession} server action inside a
 * transition and let it redirect to Stripe Checkout; the manage button submits
 * {@link createPortalSession}. A plan whose price id is unset for the selected
 * interval is disabled and annotated.
 */
export function PricingCards({ plans, currentPlanId }: PricingCardsProps) {
  const [annualBilling, setAnnualBilling] = useState(false);
  const interval = annualBilling ? "annual" : "monthly";
  const [isPending, startTransition] = useTransition();
  const [pendingPlan, setPendingPlan] = useState<string | null>(null);

  function handleCheckout(planId: "pro" | "enterprise") {
    setPendingPlan(planId);
    startTransition(async () => {
      try {
        await createCheckoutSession(planId, interval);
      } catch (error) {
        // A successful action redirects and never returns; reaching here means
        // it genuinely failed (e.g. price not configured).
        unstable_rethrow(error);
        setPendingPlan(null);
        toast.error("Couldn't start checkout", {
          description:
            error instanceof Error
              ? error.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  function handleManage() {
    setPendingPlan("__portal__");
    startTransition(async () => {
      try {
        await createPortalSession();
      } catch (error) {
        unstable_rethrow(error);
        setPendingPlan(null);
        toast.error("Couldn't open the billing portal", {
          description:
            error instanceof Error
              ? error.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-center gap-3">
        <Label
          htmlFor="billing-interval-toggle"
          data-active={!annualBilling}
          className="cursor-pointer text-sm text-muted-foreground data-[active=true]:text-foreground"
        >
          Monthly
        </Label>
        <Switch
          id="billing-interval-toggle"
          checked={annualBilling}
          onCheckedChange={setAnnualBilling}
          disabled={isPending}
          aria-label="Toggle annual billing"
        />
        <Label
          htmlFor="billing-interval-toggle"
          data-active={annualBilling}
          className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground data-[active=true]:text-foreground"
        >
          Annual
          <Badge variant="secondary" className="bg-success/15 text-success">
            Save 2 months
          </Badge>
        </Label>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const amount =
            interval === "annual"
              ? plan.annualPriceDisplay
              : plan.monthlyPriceDisplay;
          const isFree = plan.id === "free";
          const isCurrent = plan.id === currentPlanId;
          const highlighted = plan.id === "pro";
          const priceAvailable = isFree || plan.available[interval];
          const isThisPending = pendingPlan === plan.id && isPending;
          const portalPending = pendingPlan === "__portal__" && isPending;

          return (
            <Card
              key={plan.id}
              className={cn(
                "relative h-full",
                highlighted && "ring-2 ring-primary",
              )}
            >
              {highlighted ? (
                <div className="absolute top-0 right-(--card-spacing) -translate-y-1/2">
                  <Badge>Most popular</Badge>
                </div>
              ) : null}

              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {isCurrent ? (
                    <Badge variant="outline" className="font-normal">
                      Current
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-6">
                <div className="flex items-baseline gap-1">
                  <span className="font-heading text-4xl font-semibold tracking-tight">
                    {usd.format(amount)}
                  </span>
                  {!isFree ? (
                    <span className="text-sm text-muted-foreground">
                      {interval === "annual" ? "/year" : "/month"}
                    </span>
                  ) : null}
                </div>

                <ul className="flex flex-col gap-2.5 text-sm">
                  {plan.features.map((label) => (
                    <li key={label} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter className="flex-col items-stretch gap-2 border-t-0 bg-transparent pt-0">
                {renderCta({
                  plan,
                  isFree,
                  isCurrent,
                  highlighted,
                  priceAvailable,
                  isThisPending,
                  portalPending,
                  disabled: isPending,
                  onCheckout: handleCheckout,
                  onManage: handleManage,
                })}
                {!isFree && !priceAvailable ? (
                  <p className="text-center text-xs text-muted-foreground">
                    {interval === "annual" ? "Annual" : "Monthly"} billing is
                    not available yet.
                  </p>
                ) : null}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function renderCta({
  plan,
  isFree,
  isCurrent,
  highlighted,
  priceAvailable,
  isThisPending,
  portalPending,
  disabled,
  onCheckout,
  onManage,
}: {
  plan: PlanView;
  isFree: boolean;
  isCurrent: boolean;
  highlighted: boolean;
  priceAvailable: boolean;
  isThisPending: boolean;
  portalPending: boolean;
  disabled: boolean;
  onCheckout: (planId: "pro" | "enterprise") => void;
  onManage: () => void;
}) {
  // The viewer's current paid plan -> let them manage it in the portal.
  if (isCurrent && !isFree) {
    return (
      <Button
        variant="outline"
        className="w-full"
        onClick={onManage}
        disabled={disabled}
      >
        {portalPending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        Manage billing
      </Button>
    );
  }

  if (isFree) {
    return (
      <Button variant="outline" className="w-full" disabled>
        {isCurrent ? "Your plan" : "Included"}
      </Button>
    );
  }

  return (
    <Button
      variant={highlighted ? "default" : "outline"}
      className="w-full"
      disabled={disabled || !priceAvailable}
      onClick={() => onCheckout(plan.id as "pro" | "enterprise")}
    >
      {isThisPending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : null}
      Upgrade to {plan.name}
    </Button>
  );
}

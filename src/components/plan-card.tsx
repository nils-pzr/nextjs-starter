import type { ReactNode } from "react";
import { Check } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BillingInterval, Plan } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

/**
 * Format a whole-dollar amount as USD with no trailing cents.
 *
 * The plan catalogue stores display prices as whole currency units
 * (e.g. `20` -> `$20`), so we render with zero fraction digits.
 */
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/**
 * Human-readable labels for the boolean feature flags on a plan. Only keys
 * present here are surfaced; unknown keys are ignored so the catalogue can grow
 * without breaking the UI.
 */
const FEATURE_LABELS: Record<string, string> = {
  apiAccess: "API access",
  prioritySupport: "Priority support",
  customDomains: "Custom domains",
  sso: "Single sign-on (SSO)",
};

function formatLimit(value: number, noun: string): string {
  if (!Number.isFinite(value)) {
    return `Unlimited ${noun}`;
  }
  return `${value.toLocaleString("en-US")} ${noun}${value === 1 ? "" : "s"}`;
}

export interface PlanCardProps {
  plan: Plan;
  interval: BillingInterval;
  /** Visually emphasise this plan (e.g. the recommended tier). */
  highlighted?: boolean;
  /** Mark this plan as the viewer's current plan. */
  current?: boolean;
  /** Call-to-action rendered in the footer (button, form, link…). */
  cta: ReactNode;
}

/**
 * Presentational pricing card for a single plan. Pure server component: all
 * interactivity lives in the `cta` slot supplied by the caller.
 */
export function PlanCard({
  plan,
  interval,
  highlighted = false,
  current = false,
  cta,
}: PlanCardProps) {
  const amount =
    interval === "annual" ? plan.annualPriceDisplay : plan.monthlyPriceDisplay;
  const isFree = amount === 0;
  const suffix = interval === "annual" ? "/year" : "/month";

  const includedFeatures = Object.entries(plan.features)
    .filter(([, enabled]) => enabled)
    .map(([key]) => FEATURE_LABELS[key] ?? key);

  return (
    <Card
      className={cn("relative h-full", highlighted && "ring-2 ring-primary")}
    >
      {highlighted ? (
        <div className="absolute top-0 right-(--card-spacing) -translate-y-1/2">
          <Badge>Most popular</Badge>
        </div>
      ) : null}

      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle className="text-lg">{plan.name}</CardTitle>
          {current ? (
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
            <span className="text-sm text-muted-foreground">{suffix}</span>
          ) : null}
        </div>

        <ul className="flex flex-col gap-2.5 text-sm">
          <FeatureItem>
            {formatLimit(plan.limits.projects, "project")}
          </FeatureItem>
          <FeatureItem>
            {formatLimit(plan.limits.apiRequestsPerMonth, "API request")} /
            month
          </FeatureItem>
          {includedFeatures.map((label) => (
            <FeatureItem key={label}>{label}</FeatureItem>
          ))}
        </ul>
      </CardContent>

      <CardFooter className="border-t-0 bg-transparent pt-0">
        {/* The CTA spans the full footer width for a balanced card. */}
        <div className="w-full">{cta}</div>
      </CardFooter>
    </Card>
  );
}

function FeatureItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Check
        className="mt-0.5 size-4 shrink-0 text-success"
        aria-hidden="true"
      />
      <span className="text-foreground">{children}</span>
    </li>
  );
}

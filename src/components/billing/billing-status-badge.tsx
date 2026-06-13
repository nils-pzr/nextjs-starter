import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";
import type { SubscriptionStatus } from "@/db/types";
import { cn } from "@/lib/utils";

type BadgeVariant = ComponentProps<typeof Badge>["variant"];

interface StatusDisplay {
  label: string;
  variant: BadgeVariant;
  /** Extra classes layered on top of the variant for success/warning hues. */
  className?: string;
}

/**
 * Map a Stripe subscription status to a label + visual treatment.
 *
 * The base Badge has no success/warning variant, so those hues are applied via
 * the semantic `--success` / `--warning` tokens on top of a neutral variant —
 * keeping the mapping dark-mode correct.
 */
const STATUS_DISPLAY: Record<SubscriptionStatus, StatusDisplay> = {
  active: {
    label: "Active",
    variant: "secondary",
    className: "bg-success text-success-foreground",
  },
  trialing: {
    label: "Trialing",
    variant: "default",
  },
  past_due: {
    label: "Past due",
    variant: "secondary",
    className: "bg-warning text-warning-foreground",
  },
  unpaid: {
    label: "Unpaid",
    variant: "secondary",
    className: "bg-warning text-warning-foreground",
  },
  canceled: {
    label: "Canceled",
    variant: "secondary",
  },
  incomplete: {
    label: "Incomplete",
    variant: "secondary",
    className: "bg-warning text-warning-foreground",
  },
  incomplete_expired: {
    label: "Expired",
    variant: "secondary",
  },
  paused: {
    label: "Paused",
    variant: "secondary",
  },
};

export interface BillingStatusBadgeProps {
  status: SubscriptionStatus;
  className?: string;
}

/**
 * Renders a {@link Badge} reflecting the current subscription status.
 */
export function BillingStatusBadge({
  status,
  className,
}: BillingStatusBadgeProps) {
  const display = STATUS_DISPLAY[status];
  return (
    <Badge
      variant={display.variant}
      className={cn(display.className, className)}
    >
      {display.label}
    </Badge>
  );
}

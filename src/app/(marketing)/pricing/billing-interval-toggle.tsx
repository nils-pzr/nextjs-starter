"use client";

import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface BillingIntervalToggleProps {
  /** Pre-rendered monthly pricing table (server component output). */
  monthly: ReactNode;
  /** Pre-rendered annual pricing table (server component output). */
  annual: ReactNode;
}

/**
 * Client island that toggles between the monthly and annual pricing tables.
 *
 * Both tables are rendered on the server and passed in as props, so the
 * server-only plan catalogue never has to cross into the client bundle — this
 * island only owns a boolean and swaps which pre-rendered table is shown.
 */
export function BillingIntervalToggle({
  monthly,
  annual,
}: BillingIntervalToggleProps) {
  const [annualBilling, setAnnualBilling] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-center gap-3">
        <Label
          htmlFor="billing-interval"
          data-active={!annualBilling}
          className="cursor-pointer text-sm text-muted-foreground data-[active=true]:text-foreground"
        >
          Monthly
        </Label>
        <Switch
          id="billing-interval"
          checked={annualBilling}
          onCheckedChange={setAnnualBilling}
          aria-label="Toggle annual billing"
        />
        <Label
          htmlFor="billing-interval"
          data-active={annualBilling}
          className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground data-[active=true]:text-foreground"
        >
          Annual
          <Badge variant="secondary" className="bg-success/15 text-success">
            Save 2 months
          </Badge>
        </Label>
      </div>

      <div className="mt-12">{annualBilling ? annual : monthly}</div>
    </div>
  );
}

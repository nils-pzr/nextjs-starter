import Link from "next/link";
import type { Metadata } from "next";

import { PricingTable } from "@/components/pricing-table";
import { Button } from "@/components/ui/button";

import { BillingIntervalToggle } from "./billing-interval-toggle";

export const metadata: Metadata = {
  title: "Pricing — Acme",
  description:
    "Simple, transparent pricing. Start free and upgrade as you grow. Monthly or annual billing.",
};

/**
 * Standalone pricing page. Server component: it pre-renders the monthly and
 * annual pricing tables (which import the server-only plan catalogue) and hands
 * both to a small client island that toggles between them.
 */
export default function PricingPage() {
  // All marketing CTAs route to signup; the billing page handles real checkout.
  const cta = (plan: string) => (
    <Button
      variant={plan === "pro" ? "default" : "outline"}
      className="w-full"
      asChild
    >
      <Link href="/register">
        {plan === "free" ? "Get started" : "Start free trial"}
      </Link>
    </Button>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Pricing that scales with you
        </h1>
        <p className="mt-4 text-lg text-pretty text-muted-foreground">
          Start free, no credit card required. Upgrade for more projects, API
          access and priority support — and save with annual billing.
        </p>
      </div>

      <div className="mt-12">
        <BillingIntervalToggle
          monthly={
            <PricingTable
              interval="monthly"
              ctaSlot={({ plan }) => cta(plan)}
            />
          }
          annual={
            <PricingTable interval="annual" ctaSlot={({ plan }) => cta(plan)} />
          }
        />
      </div>

      <p className="mt-12 text-center text-sm text-muted-foreground">
        Questions about a plan?{" "}
        <Link
          href="/register"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Create an account
        </Link>{" "}
        and explore for free.
      </p>
    </div>
  );
}

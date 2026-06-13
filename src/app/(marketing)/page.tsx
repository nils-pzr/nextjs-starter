import Link from "next/link";
import type { Metadata } from "next";

import { Cta } from "@/components/marketing/cta";
import { Features } from "@/components/marketing/features";
import { Hero } from "@/components/marketing/hero";
import { PricingTable } from "@/components/pricing-table";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Acme — Ship your SaaS in days, not months",
  description:
    "The production-ready Next.js starter with authentication, billing, email and a polished dashboard built in.",
};

/**
 * Landing page at "/". Server component composing the marketing sections plus
 * an inline pricing preview that links into the standalone pricing page.
 */
export default function LandingPage() {
  return (
    <>
      <Hero />
      <Features />

      <section id="pricing" className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-4 text-lg text-pretty text-muted-foreground">
              Start free and upgrade as you grow. No hidden fees, cancel
              anytime.
            </p>
          </div>

          <div className="mt-16">
            <PricingTable
              interval="monthly"
              ctaSlot={({ plan }) => (
                <Button
                  variant={plan === "pro" ? "default" : "outline"}
                  className="w-full"
                  asChild
                >
                  <Link href={plan === "free" ? "/register" : "/pricing"}>
                    {plan === "free" ? "Get started" : "Choose plan"}
                  </Link>
                </Button>
              )}
            />
          </div>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            Looking for annual billing?{" "}
            <Link
              href="/pricing"
              className="font-medium text-foreground underline underline-offset-4"
            >
              See all plans and pricing
            </Link>
          </p>
        </div>
      </section>

      <Cta />
    </>
  );
}

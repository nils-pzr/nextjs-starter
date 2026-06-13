import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Landing-page hero. Server component — purely presentational, no interactivity
 * beyond plain links, so it stays out of the client bundle.
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border">
      {/* Subtle radial glow behind the headline. Semantic tokens keep it
          dark-mode correct. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklch,var(--primary),transparent_85%),transparent)]"
      />

      <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center sm:py-32">
        <span className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          The production-ready Next.js starter
        </span>

        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Ship your SaaS in days, not months
        </h1>

        <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
          Acme gives you authentication, billing, email and a polished dashboard
          out of the box — so you can focus on the product your customers
          actually came for.
        </p>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/register">
              Get started free
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/pricing">View pricing</Link>
          </Button>
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          No credit card required. Free forever for your first project.
        </p>
      </div>
    </section>
  );
}

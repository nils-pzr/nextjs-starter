import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Closing call-to-action band for the landing page. Server component.
 */
export function Cta() {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <div className="relative overflow-hidden rounded-2xl bg-card px-6 py-16 text-center ring-1 ring-foreground/10 sm:px-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklch,var(--primary),transparent_88%),transparent)]"
          />

          <h2 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Ready to build something great?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-pretty text-muted-foreground">
            Start free and upgrade when you grow. Set up your account in under a
            minute.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/register">
                Create your account
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/pricing">Compare plans</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

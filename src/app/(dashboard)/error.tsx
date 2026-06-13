"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Error boundary for the authenticated app. Catches render/runtime errors in
 * dashboard pages and offers a retry (`reset()`) plus an escape hatch home.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the error to the console / monitoring in dev; in production the
    // framework reports digests automatically.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
      <div
        className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"
        aria-hidden="true"
      >
        <TriangleAlert className="size-6" />
      </div>
      <div className="grid gap-1.5">
        <h1 className="font-heading text-lg font-semibold text-foreground">
          Something went wrong
        </h1>
        <p className="max-w-sm text-sm text-pretty text-muted-foreground">
          An unexpected error occurred while loading this page. You can try
          again or head back to your dashboard.
        </p>
        {error.digest ? (
          <p className="text-xs text-muted-foreground/70">
            Error reference: {error.digest}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

import Link from "next/link";

import { Button } from "@/components/ui/button";

/**
 * Global 404. Rendered for any unmatched route across marketing and app.
 * Offers a path home and to the dashboard.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="grid gap-2">
        <p className="font-heading text-sm font-medium tracking-widest text-muted-foreground uppercase">
          404
        </p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Page not found
        </h1>
        <p className="mx-auto max-w-md text-sm text-pretty text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or may have been
          moved. Let&apos;s get you back on track.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button asChild>
          <Link href="/">Back home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    </main>
  );
}

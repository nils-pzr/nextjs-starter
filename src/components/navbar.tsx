"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";

import { useSession } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV_LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
] as const;

function BrandMark() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-md font-heading text-base font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        className="flex size-7 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
        aria-hidden="true"
      >
        A
      </span>
      Acme
    </Link>
  );
}

/**
 * Auth-aware CTA cluster. While the session is loading we hold space with a
 * skeleton to avoid layout shift; signed-in users get a Dashboard link, anon
 * users get Log in / Sign up.
 */
function AuthCta() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return <Skeleton className="h-8 w-32" />;
  }

  if (session) {
    return (
      <Button asChild size="sm">
        <Link href="/dashboard">Dashboard</Link>
      </Button>
    );
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Log in</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/register">Sign up</Link>
      </Button>
    </>
  );
}

/**
 * Marketing top navigation. Sticky, translucent, with a desktop link row and a
 * mobile sheet. Client component because it reads the session and owns the
 * theme toggle + mobile menu state.
 */
export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <BrandMark />
          <nav
            className="hidden items-center gap-6 md:flex"
            aria-label="Primary"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden items-center gap-2 md:flex">
            <AuthCta />
          </div>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Open menu"
              >
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>
                  <BrandMark />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-2" aria-label="Mobile">
                {NAV_LINKS.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Link
                      href={link.href}
                      className="rounded-md px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <Separator className="my-2" />
              <div className="flex flex-col gap-2 px-4">
                <MobileAuthCta onNavigate={() => setOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

function MobileAuthCta({ onNavigate }: { onNavigate: () => void }) {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-full" />;
  }

  if (session) {
    return (
      <Button asChild size="lg" className="w-full" onClick={onNavigate}>
        <Link href="/dashboard">Dashboard</Link>
      </Button>
    );
  }

  return (
    <>
      <Button
        asChild
        variant="outline"
        size="lg"
        className="w-full"
        onClick={onNavigate}
      >
        <Link href="/login">Log in</Link>
      </Button>
      <Button asChild size="lg" className="w-full" onClick={onNavigate}>
        <Link href="/register">Sign up</Link>
      </Button>
    </>
  );
}

import Link from "next/link";

type FooterLink = { href: string; label: string };
type FooterColumn = { heading: string; links: FooterLink[] };

const COLUMNS: FooterColumn[] = [
  {
    heading: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/blog", label: "Blog" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/legal-notice", label: "Legal Notice" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

/**
 * Static marketing footer: brand blurb plus simple link columns and copyright.
 * Server component — no interactivity.
 */
export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="flex flex-col gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight text-foreground"
            >
              <span
                className="flex size-7 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
                aria-hidden="true"
              >
                A
              </span>
              Acme
            </Link>
            <p className="max-w-xs text-sm text-pretty text-muted-foreground">
              The production-ready SaaS starter with auth, billing, and email
              built in. Ship faster.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <h2 className="text-sm font-medium text-foreground">
                {column.heading}
              </h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 border-t border-border/60 pt-6">
          <p className="text-sm text-muted-foreground">
            &copy; {year} Acme, Inc. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

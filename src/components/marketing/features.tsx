import {
  CreditCard,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const FEATURES: readonly Feature[] = [
  {
    icon: Lock,
    title: "Authentication built in",
    description:
      "Email/password, magic links and social sign-in with secure sessions and email verification — ready on day one.",
  },
  {
    icon: CreditCard,
    title: "Stripe billing",
    description:
      "Subscriptions, checkout, the customer portal and webhook-driven plan gating, wired end to end.",
  },
  {
    icon: Mail,
    title: "Transactional email",
    description:
      "Beautiful, themeable emails for verification, password resets and receipts — no template wrangling.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by default",
    description:
      "Rate limiting, CSRF protection and hardened headers come configured, so you start from a safe baseline.",
  },
  {
    icon: Moon,
    title: "Dark mode",
    description:
      "A carefully tuned light and dark theme using OKLCH design tokens that stay legible everywhere.",
  },
  {
    icon: Zap,
    title: "Fast by design",
    description:
      "Next.js 16 App Router with server components, streaming and a typed data layer for instant page loads.",
  },
];

/**
 * Feature grid for the landing page. Server component — static content.
 */
export function Features() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-16 border-b border-border"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="features-heading"
            className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
          >
            Everything you need to launch
          </h2>
          <p className="mt-4 text-lg text-pretty text-muted-foreground">
            The undifferentiated heavy lifting is done. Acme handles the
            plumbing so your team ships features, not boilerplate.
          </p>
        </div>

        <ul className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <li key={feature.title} className="flex flex-col">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-heading text-base font-medium">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-pretty text-muted-foreground">
                  {feature.description}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

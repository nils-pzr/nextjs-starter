import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

/**
 * Discriminated union describing every billing email variant. The `kind`
 * field selects the headline, body copy and (where relevant) CTA.
 *
 * - `receipt`              — a successful charge / invoice.
 * - `subscription_updated` — plan or renewal change.
 * - `subscription_canceled` — subscription set to end (or already ended).
 */
export type BillingEvent =
  | { kind: "receipt"; plan: string; amount: string; invoiceUrl?: string }
  | { kind: "subscription_updated"; plan: string; renewsAt: string }
  | { kind: "subscription_canceled"; endsAt: string };

export interface BillingNotificationProps {
  name?: string;
  event: BillingEvent;
}

interface BillingContent {
  preview: string;
  heading: string;
  body: React.ReactNode;
  cta?: { href: string; label: string };
}

function getContent(event: BillingEvent): BillingContent {
  switch (event.kind) {
    case "receipt":
      return {
        preview: `Your ${brand.appName} receipt for ${event.plan}`,
        heading: "Payment received",
        body: (
          <>
            <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
              Thanks for your payment. We&apos;ve successfully charged{" "}
              <strong>{event.amount}</strong> for your{" "}
              <strong>{event.plan}</strong> plan.
            </Text>
          </>
        ),
        cta: event.invoiceUrl
          ? { href: event.invoiceUrl, label: "View invoice" }
          : undefined,
      };
    case "subscription_updated":
      return {
        preview: `Your ${brand.appName} subscription was updated`,
        heading: "Subscription updated",
        body: (
          <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
            Your subscription is now on the <strong>{event.plan}</strong> plan.
            It will renew on <strong>{event.renewsAt}</strong>.
          </Text>
        ),
      };
    case "subscription_canceled":
      return {
        preview: `Your ${brand.appName} subscription has been canceled`,
        heading: "Subscription canceled",
        body: (
          <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
            Your subscription has been canceled and you&apos;ll retain access
            until <strong>{event.endsAt}</strong>. We&apos;re sorry to see you
            go — you can resubscribe at any time.
          </Text>
        ),
      };
  }
}

export function BillingNotification({ name, event }: BillingNotificationProps) {
  const greeting = name ? `Hi ${name},` : "Hi there,";
  const content = getContent(event);

  return (
    <EmailLayout preview={content.preview}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        {content.heading}
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        {greeting}
      </Text>
      {content.body}

      {content.cta ? (
        <Section className="mt-6">
          <EmailButton href={content.cta.href}>{content.cta.label}</EmailButton>
        </Section>
      ) : null}

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        Questions about your billing? Reply to this email or contact{" "}
        {brand.supportEmail}.
      </Text>
    </EmailLayout>
  );
}

BillingNotification.PreviewProps = {
  name: "Ada",
  event: {
    kind: "receipt",
    plan: "Pro (Annual)",
    amount: "$120.00",
    invoiceUrl: "https://acme.example.com/billing/invoice/preview",
  },
} satisfies BillingNotificationProps;

export default BillingNotification;

import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

export interface WelcomeProps {
  name?: string;
  /** Where the CTA should land — typically the dashboard. */
  url: string;
}

export function Welcome({ name, url }: WelcomeProps) {
  const greeting = name ? `Welcome aboard, ${name}!` : "Welcome aboard!";

  return (
    <EmailLayout preview={`Welcome to ${brand.appName}`}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        {greeting}
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        We&apos;re thrilled to have you at {brand.appName}. Your account is all
        set up and ready to go.
      </Text>
      <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
        Jump into your dashboard to get started.
      </Text>

      <Section className="mt-6">
        <EmailButton href={url}>Go to your dashboard</EmailButton>
      </Section>

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        Have a question or need a hand? Just reply to this email — we&apos;re
        happy to help.
      </Text>
    </EmailLayout>
  );
}

Welcome.PreviewProps = {
  name: "Ada",
  url: "https://acme.example.com/dashboard",
} satisfies WelcomeProps;

export default Welcome;

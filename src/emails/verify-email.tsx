import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

export interface VerifyEmailProps {
  name?: string;
  url: string;
}

export function VerifyEmail({ name, url }: VerifyEmailProps) {
  const greeting = name ? `Hi ${name},` : "Hi there,";

  return (
    <EmailLayout preview={`Verify your ${brand.appName} email address`}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        Verify your email
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        {greeting}
      </Text>
      <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
        Thanks for signing up for {brand.appName}. Please confirm that this is
        your email address by clicking the button below.
      </Text>

      <Section className="mt-6">
        <EmailButton href={url}>Verify email address</EmailButton>
      </Section>

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        If the button doesn&apos;t work, copy and paste this link into your
        browser:
        <br />
        {url}
      </Text>
      <Text className="mt-4 text-[13px] leading-6 text-[#6b7280]">
        If you didn&apos;t create an account, you can safely ignore this email.
      </Text>
    </EmailLayout>
  );
}

VerifyEmail.PreviewProps = {
  name: "Ada",
  url: "https://acme.example.com/verify-email?token=preview-token",
} satisfies VerifyEmailProps;

export default VerifyEmail;

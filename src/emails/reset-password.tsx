import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

export interface ResetPasswordProps {
  name?: string;
  url: string;
}

export function ResetPassword({ name, url }: ResetPasswordProps) {
  const greeting = name ? `Hi ${name},` : "Hi there,";

  return (
    <EmailLayout preview={`Reset your ${brand.appName} password`}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        Reset your password
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        {greeting}
      </Text>
      <Text className="mt-2 text-[14px] leading-6 text-[#374151]">
        We received a request to reset the password for your {brand.appName}{" "}
        account. Click the button below to choose a new password.
      </Text>

      <Section className="mt-6">
        <EmailButton href={url}>Reset password</EmailButton>
      </Section>

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        If the button doesn&apos;t work, copy and paste this link into your
        browser:
        <br />
        {url}
      </Text>
      <Text className="mt-4 text-[13px] leading-6 text-[#6b7280]">
        This link will expire soon. If you didn&apos;t request a password reset,
        you can safely ignore this email — your password will remain unchanged.
      </Text>
    </EmailLayout>
  );
}

ResetPassword.PreviewProps = {
  name: "Ada",
  url: "https://acme.example.com/reset-password?token=preview-token",
} satisfies ResetPasswordProps;

export default ResetPassword;

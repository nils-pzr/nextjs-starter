import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

export interface MagicLinkProps {
  url: string;
}

export function MagicLink({ url }: MagicLinkProps) {
  return (
    <EmailLayout preview={`Your ${brand.appName} sign-in link`}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        Sign in to {brand.appName}
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        Click the button below to securely sign in to your account. No password
        required.
      </Text>

      <Section className="mt-6">
        <EmailButton href={url}>Sign in</EmailButton>
      </Section>

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        If the button doesn&apos;t work, copy and paste this link into your
        browser:
        <br />
        {url}
      </Text>
      <Text className="mt-4 text-[13px] leading-6 text-[#6b7280]">
        This link will expire shortly and can only be used once. If you
        didn&apos;t request it, you can safely ignore this email.
      </Text>
    </EmailLayout>
  );
}

MagicLink.PreviewProps = {
  url: "https://acme.example.com/magic-link?token=preview-token",
} satisfies MagicLinkProps;

export default MagicLink;

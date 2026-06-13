import { Heading, Section, Text } from "@react-email/components";

import { brand } from "./components/brand";
import { EmailButton } from "./components/button";
import { EmailLayout } from "./components/email-layout";

export interface DeleteAccountProps {
  name?: string;
  url: string;
}

export function DeleteAccount({ name, url }: DeleteAccountProps) {
  return (
    <EmailLayout preview={`Confirm deletion of your ${brand.appName} account`}>
      <Heading className="m-0 text-[22px] font-semibold text-[#0a0a0a]">
        Confirm account deletion
      </Heading>
      <Text className="mt-4 text-[14px] leading-6 text-[#374151]">
        {name ? `Hi ${name}, ` : ""}we received a request to permanently delete
        your {brand.appName} account. This action cannot be undone — your data
        and any active subscription will be removed.
      </Text>

      <Section className="mt-6">
        <EmailButton href={url}>Delete my account</EmailButton>
      </Section>

      <Text className="mt-6 text-[13px] leading-6 text-[#6b7280]">
        If the button doesn&apos;t work, copy and paste this link into your
        browser:
        <br />
        {url}
      </Text>
      <Text className="mt-4 text-[13px] leading-6 text-[#6b7280]">
        This link expires shortly. If you didn&apos;t request this, you can
        safely ignore this email — your account will remain active.
      </Text>
    </EmailLayout>
  );
}

DeleteAccount.PreviewProps = {
  name: "Jordan",
  url: "https://acme.example.com/api/auth/delete-user/callback?token=preview-token",
} satisfies DeleteAccountProps;

export default DeleteAccount;

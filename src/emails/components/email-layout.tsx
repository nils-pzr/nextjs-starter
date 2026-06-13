import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
  pixelBasedPreset,
} from "@react-email/components";

import { brand } from "./brand";

export interface EmailLayoutProps {
  /** Inbox preview snippet shown by most email clients. */
  preview: string;
  children: React.ReactNode;
}

/**
 * Shared chrome for every transactional email: HTML document, Tailwind
 * provider (pixel-based preset for email-client compatibility), branded
 * header, content container and footer.
 */
export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
          theme: {
            extend: {
              colors: {
                brand: brand.colors.brand,
                "brand-dark": brand.colors.brandDark,
                muted: brand.colors.muted,
              },
            },
          },
        }}
      >
        <Body className="m-0 bg-[#f9fafb] p-0 font-sans text-[#0a0a0a]">
          <Container className="mx-auto my-0 w-full max-w-[600px] px-2 py-8">
            <Section className="px-6 pb-2">
              <Img
                src={brand.logoUrl}
                alt={brand.appName}
                width="120"
                height="36"
                className="h-auto"
              />
            </Section>

            <Section className="rounded-2xl border border-solid border-[#e5e7eb] bg-white px-8 py-8">
              {children}
            </Section>

            <Section className="px-6 pt-6">
              <Hr className="my-4 border-[#e5e7eb]" />
              <Text className="m-0 text-[12px] leading-5 text-[#6b7280]">
                Need help? Contact us at{" "}
                <Link
                  href={`mailto:${brand.supportEmail}`}
                  className="text-[#4f46e5] underline"
                >
                  {brand.supportEmail}
                </Link>
                .
              </Text>
              <Text className="m-0 mt-2 text-[12px] leading-5 text-[#6b7280]">
                &copy; {new Date().getFullYear()} {brand.appName}. All rights
                reserved.
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default EmailLayout;

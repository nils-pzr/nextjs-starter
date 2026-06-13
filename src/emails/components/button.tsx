import { Button as REButton } from "@react-email/components";

import { brand } from "./brand";

export interface EmailButtonProps {
  href: string;
  children: React.ReactNode;
}

/**
 * Branded call-to-action button for transactional emails.
 *
 * Uses Tailwind utility classes (resolved at render time by the surrounding
 * `<Tailwind>` provider) with inline-style fallbacks so the button renders
 * consistently across email clients that strip `<style>` blocks.
 */
export function EmailButton({ href, children }: EmailButtonProps) {
  return (
    <REButton
      href={href}
      className="bg-brand rounded-lg px-5 py-3 text-center text-sm font-semibold text-white no-underline"
      style={{
        backgroundColor: brand.colors.brand,
        color: "#ffffff",
      }}
    >
      {children}
    </REButton>
  );
}

export default EmailButton;

/**
 * Centralized brand tokens for transactional emails.
 *
 * Imported by BOTH the React Email preview server (`pnpm email:dev`) and the
 * server-side send layer, so this file must stay free of any app-only or
 * server-only imports.
 */

export const brand = {
  appName: "Acme",
  /** Absolute https URL — email clients cannot resolve relative paths. */
  logoUrl: "https://acme.example.com/logo.png",
  supportEmail: "support@acme.example.com",
  /** Fallback marketing/site URL shown in the footer. */
  websiteUrl: "https://acme.example.com",
  colors: {
    /** Primary brand / CTA color. */
    brand: "#4f46e5",
    brandDark: "#4338ca",
    foreground: "#0a0a0a",
    muted: "#6b7280",
    border: "#e5e7eb",
    background: "#ffffff",
    surface: "#f9fafb",
  },
} as const;

export type Brand = typeof brand;

import { env } from "@/env";

/**
 * Resolved email configuration, derived from validated env vars.
 *
 * `apiKey` is optional: in development emails fall back to a console log so the
 * app boots without Resend credentials. In production a missing key is a hard
 * error — we never want to silently drop transactional mail.
 */
export const emailConfig = {
  apiKey: env.RESEND_API_KEY,
  from: env.EMAIL_FROM,
  replyTo: env.EMAIL_REPLY_TO,
  appUrl: env.NEXT_PUBLIC_APP_URL,
  isProduction: env.NODE_ENV === "production",
} as const;

// NOTE: the "RESEND_API_KEY required in production" check is enforced at SEND
// time (see send.ts), NOT here. A top-level throw would fire during `next build`
// (which runs with NODE_ENV=production), breaking the build even though no mail
// is being sent. Build-time !== run-time.

export type EmailConfig = typeof emailConfig;

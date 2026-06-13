/**
 * Public entrypoint for the email domain.
 *
 * Call sites (auth, billing) import ONLY from "@/lib/email" — never from the
 * internal modules or the `@/emails/*` templates directly.
 */
export {
  sendVerifyEmail,
  sendResetPasswordEmail,
  sendMagicLinkEmail,
  sendWelcomeEmail,
  sendDeleteAccountEmail,
  sendBillingNotificationEmail,
} from "./templates";

export type { SendResult, BillingEvent } from "./templates";

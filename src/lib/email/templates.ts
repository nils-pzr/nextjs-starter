import "server-only";

import {
  BillingNotification,
  type BillingEvent,
} from "@/emails/billing-notification";
import { DeleteAccount } from "@/emails/delete-account";
import { MagicLink } from "@/emails/magic-link";
import { ResetPassword } from "@/emails/reset-password";
import { VerifyEmail } from "@/emails/verify-email";
import { Welcome } from "@/emails/welcome";

import { emailConfig } from "./config";
import { sendEmail, type SendResult } from "./send";

export type { BillingEvent } from "@/emails/billing-notification";
export type { SendResult } from "./send";

/**
 * Verification token from a Better Auth URL is the most stable id available for
 * idempotency without persisting state. Falls back gracefully if absent.
 */
function tokenFromUrl(url: string): string | null {
  try {
    return new URL(url).searchParams.get("token");
  } catch {
    return null;
  }
}

export function sendVerifyEmail({
  to,
  name,
  url,
  userId,
}: {
  to: string;
  name?: string;
  url: string;
  userId?: string;
}): Promise<SendResult> {
  const stableId = userId ?? tokenFromUrl(url);

  return sendEmail({
    to,
    subject: "Verify your email address",
    react: VerifyEmail({ name, url }),
    idempotencyKey: stableId ? `verify-email:${stableId}` : undefined,
  });
}

export function sendResetPasswordEmail({
  to,
  name,
  url,
  userId,
}: {
  to: string;
  name?: string;
  url: string;
  userId?: string;
}): Promise<SendResult> {
  const stableId = userId ?? tokenFromUrl(url);

  return sendEmail({
    to,
    subject: "Reset your password",
    react: ResetPassword({ name, url }),
    idempotencyKey: stableId ? `reset-password:${stableId}` : undefined,
  });
}

export function sendMagicLinkEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}): Promise<SendResult> {
  const token = tokenFromUrl(url);

  return sendEmail({
    to,
    subject: "Your sign-in link",
    react: MagicLink({ url }),
    idempotencyKey: token ? `magic-link:${token}` : undefined,
  });
}

export function sendWelcomeEmail({
  to,
  name,
  userId,
}: {
  to: string;
  name?: string;
  userId?: string;
}): Promise<SendResult> {
  return sendEmail({
    to,
    subject: "Welcome to Acme",
    react: Welcome({ name, url: `${emailConfig.appUrl}/dashboard` }),
    idempotencyKey: userId ? `welcome:${userId}` : undefined,
  });
}

export function sendDeleteAccountEmail({
  to,
  name,
  url,
  userId,
}: {
  to: string;
  name?: string;
  url: string;
  userId?: string;
}): Promise<SendResult> {
  const stableId = userId ?? tokenFromUrl(url);

  return sendEmail({
    to,
    subject: "Confirm your account deletion",
    react: DeleteAccount({ name, url }),
    idempotencyKey: stableId ? `delete-account:${stableId}` : undefined,
  });
}

function billingSubject(event: BillingEvent): string {
  switch (event.kind) {
    case "receipt":
      return `Your receipt for ${event.plan}`;
    case "subscription_updated":
      return "Your subscription was updated";
    case "subscription_canceled":
      return "Your subscription has been canceled";
  }
}

export function sendBillingNotificationEmail({
  to,
  name,
  event,
  idempotencyKey,
}: {
  to: string;
  name?: string;
  event: BillingEvent;
  /** Stable key (e.g. derived from the subscription state) to dedupe retries. */
  idempotencyKey?: string;
}): Promise<SendResult> {
  return sendEmail({
    to,
    subject: billingSubject(event),
    react: BillingNotification({ name, event }),
    idempotencyKey,
  });
}

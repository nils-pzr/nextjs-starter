import "server-only";

import { render } from "@react-email/render";
import type { ReactElement } from "react";

import { resend } from "./client";
import { emailConfig } from "./config";

/** Discriminated result of an email send — never throws to callers. */
export type SendResult =
  | { ok: true; id: string | null }
  | { ok: false; error: string };

interface SendEmailArgs {
  to: string;
  subject: string;
  react: ReactElement;
  /** Stable key for Resend idempotency (dedupes retries of the same message). */
  idempotencyKey?: string;
  /** Per-message reply-to override; defaults to the configured address. */
  replyTo?: string;
}

/** Truncate long plain-text bodies for the dev-console fallback log. */
function truncate(value: string, max = 500): string {
  const collapsed = value.replace(/\s+/g, " ").trim();
  return collapsed.length > max ? `${collapsed.slice(0, max)}…` : collapsed;
}

/**
 * Core email sender. Renders the React template to HTML + plain text and hands
 * off to Resend. When no Resend client is configured (dev without an API key)
 * it logs the message to the console and reports success so flows aren't
 * blocked. Errors are normalized into a result and never thrown.
 */
export async function sendEmail({
  to,
  subject,
  react,
  idempotencyKey,
  replyTo,
}: SendEmailArgs): Promise<SendResult> {
  const html = await render(react);
  const text = await render(react, { plainText: true });

  if (!resend) {
    // In production a missing key is a real misconfiguration: fail loudly so it
    // surfaces in logs/monitoring, but never throw (an unsent receipt must not
    // 500 a webhook or block a signup).
    if (emailConfig.isProduction) {
      console.error(
        `[email] RESEND_API_KEY is not configured — email NOT sent to=${to} subject="${subject}"`,
      );
      return { ok: false, error: "Email service not configured" };
    }
    // Dev fallback: log the rendered message so verify/magic-link URLs are
    // grabbable from the console without a Resend account.
    console.info(
      `[email] (dev fallback — Resend not configured) to=${to} subject="${subject}"\n${truncate(
        text,
      )}`,
    );
    return { ok: true, id: null };
  }

  try {
    const { data, error } = await resend.emails.send(
      {
        from: emailConfig.from,
        to,
        subject,
        html,
        text,
        replyTo: replyTo ?? emailConfig.replyTo,
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );

    if (error) {
      console.error(`[email] send failed to=${to} subject="${subject}"`, error);
      return { ok: false, error: error.message };
    }

    return { ok: true, id: data?.id ?? null };
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Unknown email error";
    console.error(`[email] send threw to=${to} subject="${subject}"`, cause);
    return { ok: false, error: message };
  }
}

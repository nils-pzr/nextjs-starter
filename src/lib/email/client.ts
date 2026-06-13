import "server-only";

import { Resend } from "resend";

import { emailConfig } from "./config";

/**
 * Shared Resend client.
 *
 * `null` when no API key is configured (development without credentials) — the
 * send layer detects this and logs to the console instead of calling the API.
 */
export const resend = emailConfig.apiKey
  ? new Resend(emailConfig.apiKey)
  : null;

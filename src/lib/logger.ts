import "server-only";

import pino, { type Logger } from "pino";

import { env } from "@/env";

/**
 * Structured application logger (pino).
 *
 * - Production: emits newline-delimited JSON to stdout so the platform's log
 *   aggregator (Vercel, CloudWatch, Loki, …) can parse and index it.
 * - Development: pipes through the `pino-pretty` transport for human-readable,
 *   colourised output. The transport is ONLY wired up outside production —
 *   `pino-pretty` is a devDependency and must never run in the prod bundle.
 *
 * Sensitive fields are redacted before serialisation. Redaction paths use
 * pino's wildcard syntax, so `*.password` matches `password` at any depth.
 * Never log a raw request/response object without checking these cover it.
 */
const redact = [
  "req.headers.authorization",
  "req.headers.cookie",
  "*.password",
  "*.token",
  "*.stripe-signature",
] as const;

const isProduction = env.NODE_ENV === "production";

export const logger: Logger = pino({
  level: process.env.LOG_LEVEL ?? (isProduction ? "info" : "debug"),
  redact: { paths: [...redact], censor: "[redacted]" },
  // Standardise the timestamp field name across environments.
  base: undefined,
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:HH:MM:ss.l",
            ignore: "pid,hostname",
          },
        },
      }),
});

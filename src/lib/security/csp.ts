/**
 * Content-Security-Policy construction.
 *
 * IMPORTANT: this module runs inside `proxy.ts`, which Next.js executes in the
 * Edge runtime. It MUST stay edge-safe — only Web Crypto (`crypto.randomUUID`)
 * is used, no Node built-ins, and there is no `server-only` import (that would
 * break the edge build).
 *
 * The policy is nonce-based: every response gets a fresh nonce that is injected
 * into `<script>`/`<style>` tags by Next.js so we can drop `'unsafe-inline'`.
 * Stripe.js, Checkout and the API are explicitly allowlisted.
 */

/** Generate a fresh, unguessable per-request nonce (base64 of a random UUID). */
export function generateNonce(): string {
  return btoa(crypto.randomUUID());
}

/**
 * Build the `Content-Security-Policy` header value for a given request nonce.
 *
 * @param nonce - The per-request nonce, also set on Next.js script/style tags.
 */
export function buildCsp(nonce: string): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Stripe.js must load from js.stripe.com; `strict-dynamic` lets nonced
    // scripts load their own dependencies in modern browsers.
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      "https://js.stripe.com",
    ],
    // Next.js injects the nonce on inline <style> tags as well.
    "style-src": ["'self'", `'nonce-${nonce}'`],
    "img-src": ["'self'", "data:", "https:"],
    "font-src": ["'self'", "data:"],
    // Stripe Checkout API + telemetry.
    "connect-src": ["'self'", "https://api.stripe.com"],
    // Embedded Stripe Checkout / Elements iframes.
    "frame-src": ["https://checkout.stripe.com", "https://js.stripe.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };

  return Object.entries(directives)
    .map(([directive, values]) => `${directive} ${values.join(" ")}`)
    .join("; ");
}

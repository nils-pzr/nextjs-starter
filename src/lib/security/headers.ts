import { buildCsp } from "./csp";

/**
 * Baseline security response headers.
 *
 * Edge-safe: imported by `proxy.ts` (Edge runtime). No Node built-ins, no
 * `server-only`. HSTS is only emitted in production — sending it in dev over
 * plain http would pin localhost to https and break local development.
 *
 * CSP shipping mode: REPORT-ONLY by default. A nonce + `strict-dynamic` CSP
 * cannot be *enforced* on statically-prerendered pages (they can't carry a
 * per-request nonce, so their inline framework scripts would be blocked and
 * hydration would break). Report-only lets the policy be observed without
 * breaking anything. Once your pages are verified (render dynamically where the
 * nonce is needed, or you've added hashes), set `CSP_ENFORCE=true` to switch to
 * the enforcing `Content-Security-Policy` header. See SECURITY.md.
 *
 * The hard headers below are always ENFORCED — they never break rendering.
 *
 * @param nonce - Per-request CSP nonce (see `generateNonce`).
 */
export function securityHeaders(nonce: string): Record<string, string> {
  const cspHeaderName =
    process.env.CSP_ENFORCE === "true"
      ? "Content-Security-Policy"
      : "Content-Security-Policy-Report-Only";

  const headers: Record<string, string> = {
    [cspHeaderName]: buildCsp(nonce),
    // Block MIME-type sniffing.
    "X-Content-Type-Options": "nosniff",
    // Defense-in-depth clickjacking guard (CSP frame-ancestors is primary).
    "X-Frame-Options": "DENY",
    // Send the origin on cross-origin navigations, full URL same-origin.
    "Referrer-Policy": "strict-origin-when-cross-origin",
    // Lock down powerful browser features we never use.
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    // Mitigate cross-origin Spectre-style leaks.
    "X-DNS-Prefetch-Control": "off",
  };

  // HSTS: force https for two years incl. subdomains, eligible for preload.
  // Only in production — never pin localhost.
  if (process.env.NODE_ENV === "production") {
    headers["Strict-Transport-Security"] =
      "max-age=63072000; includeSubDomains; preload";
  }

  return headers;
}

import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

import { buildCsp, generateNonce } from "@/lib/security/csp";
import { securityHeaders } from "@/lib/security/headers";

/**
 * Next 16 "proxy" — runs on the Edge runtime before every matched page route.
 *
 * This file replaces the deprecated `middleware.ts`. It is intentionally
 * edge-safe: it imports ONLY `getSessionCookie` (a pure cookie read) and the
 * edge-safe security helpers. It MUST NOT import the auth instance or the db —
 * those pull in Node-only deps and secrets and would break the edge build.
 *
 * Two responsibilities, in order:
 *  1. Optimistic route protection. Gate `/dashboard`, `/settings`, `/billing`
 *     on the presence of a session cookie, and bounce already-authed users away
 *     from `/login` and `/register`. This is a fast UX redirect only — the
 *     cookie's mere presence is not verified here. The authoritative check is
 *     `requireSession()` in a Server Component (see `server-session.ts`).
 *  2. CSP nonce + security headers. Generate a per-request nonce, expose it to
 *     the app via the `x-nonce` request header (Next.js reads this to nonce its
 *     inline scripts/styles) and emit the security headers on the response.
 */

/** Prefixes that require an authenticated session. */
const PROTECTED_PREFIXES = ["/dashboard", "/settings", "/billing"];

/** Auth pages an already-authenticated user should not see. */
const AUTH_PREFIXES = ["/login", "/register"];

/** Must match `advanced.cookiePrefix` in `auth.ts`. */
const COOKIE_PREFIX = "nextjs-starter";

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest): NextResponse {
  const { nextUrl } = request;
  const { pathname } = nextUrl;

  // Optimistic cookie read — no DB / crypto verification (edge-safe, cheap).
  const hasSessionCookie = Boolean(
    getSessionCookie(request, { cookiePrefix: COOKIE_PREFIX }),
  );

  // ── 1. Route protection ────────────────────────────────────────────────
  if (!hasSessionCookie && matchesPrefix(pathname, PROTECTED_PREFIXES)) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackURL", pathname + nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSessionCookie && matchesPrefix(pathname, AUTH_PREFIXES)) {
    return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }

  // ── 2. CSP nonce + security headers ────────────────────────────────────
  const nonce = generateNonce();
  const csp = buildCsp(nonce);

  // LOAD-BEARING: Next.js reads the nonce from the `Content-Security-Policy`
  // REQUEST header (via getScriptNonceFromHeader) to stamp it onto the inline
  // bootstrap/hydration scripts it injects. Setting only `x-nonce` is NOT
  // enough — under `strict-dynamic` with no `unsafe-inline`, un-nonced Next
  // scripts would be blocked and hydration would break in production. So we set
  // the CSP on BOTH the forwarded request headers and the response.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  for (const [key, value] of Object.entries(securityHeaders(nonce))) {
    response.headers.set(key, value);
  }

  return response;
}

/**
 * Match all page routes for CSP/nonce + protection, while excluding API routes
 * (Better Auth handles its own headers/CORS), Next internals, and static
 * assets — none of which render HTML that needs a nonce.
 */
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|woff|woff2|ttf|otf)$).*)",
  ],
};

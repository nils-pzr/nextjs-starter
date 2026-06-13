import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/lib/auth/auth";

/**
 * Read the current session on the server.
 *
 * Wrapped in React `cache` so multiple callers within a single request
 * (layout, page, server actions) share one resolution instead of hitting the
 * session store repeatedly. Returns `null` when unauthenticated.
 *
 * This is the authoritative server-side auth boundary — billing and dashboard
 * gate on it. The optimistic cookie check in `proxy.ts` is a fast-path only and
 * is NOT a substitute for this.
 */
export const getServerSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

/**
 * Require an authenticated session, or redirect to `/login`.
 *
 * Use at the top of protected RSC pages / layouts and in server actions. The
 * narrowed return type is non-null, so callers can dereference `.user` /
 * `.session` without a guard.
 */
export async function requireSession() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

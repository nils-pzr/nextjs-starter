import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth/auth";

/**
 * Catch-all Better Auth route handler.
 *
 * Mounts every Better Auth endpoint (sign-in/up, OAuth callbacks, email
 * verification, password reset, magic link, session, sign-out) under
 * `/api/auth/*`. The auth instance touches the DB and secrets, so this runs on
 * the Node.js runtime (the default for route handlers).
 */
export const { GET, POST } = toNextJsHandler(auth);

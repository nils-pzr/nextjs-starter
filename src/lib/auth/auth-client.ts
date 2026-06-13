import { magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { env } from "@/env";

/**
 * Browser-side Better Auth client.
 *
 * NOT server-only — this is imported by client components (login/register
 * forms, account menu, etc.). Only `NEXT_PUBLIC_*` env is referenced, which is
 * safe to ship to the browser. The plugin list must mirror the server's
 * (magic link) so the typed client methods line up with the server endpoints.
 */
export const authClient = createAuthClient({
  baseURL: env.NEXT_PUBLIC_APP_URL,
  plugins: [magicLinkClient()],
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
} = authClient;

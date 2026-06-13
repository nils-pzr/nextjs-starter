import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";

import { db, schema } from "@/db";
import { env } from "@/env";
import {
  sendDeleteAccountEmail,
  sendMagicLinkEmail,
  sendResetPasswordEmail,
  sendVerifyEmail,
  sendWelcomeEmail,
} from "@/lib/email";

/**
 * Social provider configuration, built conditionally.
 *
 * OAuth credentials are optional (see `src/env.ts`). A provider is only
 * registered when BOTH its id and secret are present — registering a provider
 * with `undefined` credentials would surface a broken "Sign in with X" button
 * and 500 on the callback. Absent creds simply mean the provider is disabled.
 */
const socialProviders: NonNullable<
  Parameters<typeof betterAuth>[0]["socialProviders"]
> = {};

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
  };
}

if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  };
}

/**
 * Better Auth server instance — the single source of truth for authentication.
 *
 * Server-only: this module touches the database and secrets, so it must never
 * be imported from client components. Use `@/lib/auth/auth-client` there, and
 * `@/lib/auth/server-session` for reading the session in RSC / route handlers.
 *
 * Email side effects (verification, reset, magic link) are fired with `void`
 * so a slow/failed mail provider never blocks or fails the auth response — the
 * email layer logs failures internally.
 */
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.NEXT_PUBLIC_APP_URL],

  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      void sendResetPasswordEmail({
        to: user.email,
        name: user.name,
        url,
        userId: user.id,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 3600,
    sendVerificationEmail: async ({ user, url }) => {
      void sendVerifyEmail({
        to: user.email,
        name: user.name,
        url,
        userId: user.id,
      });
    },
  },

  // Self-service account deletion (Settings → Danger Zone). Email-confirmed:
  // calling authClient.deleteUser() sends a verification link; clicking it
  // permanently deletes the account. Works for all account types (no password
  // needed) and matches the "check your email to confirm" UI copy.
  user: {
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) => {
        void sendDeleteAccountEmail({
          to: user.email,
          name: user.name,
          url,
          userId: user.id,
        });
      },
    },
  },

  // Fire a one-time welcome email right after the account row is created
  // (covers password, OAuth and magic-link signups). Best-effort, never blocks.
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          void sendWelcomeEmail({
            to: user.email,
            name: user.name,
            userId: user.id,
          });
        },
      },
    },
  },

  socialProviders,

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "github"],
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 300,
    },
  },

  advanced: {
    cookiePrefix: "nextjs-starter",
    useSecureCookies: env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    },
  },

  // Built-in brute-force protection for the auth endpoints. Tightened rules on
  // the sensitive credential/reset/magic-link routes. Storage is in-memory by
  // default (fine for a single instance); for multi-instance prod, configure a
  // secondary storage adapter. Billing endpoints use src/lib/ratelimit.ts.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/forget-password": { window: 60, max: 3 },
      "/request-password-reset": { window: 60, max: 3 },
      "/sign-in/magic-link": { window: 60, max: 5 },
    },
  },

  plugins: [
    magicLink({
      expiresIn: 300,
      // Magic links sign in EXISTING users only — they must not silently create
      // a verified account and bypass the email-verified registration funnel.
      disableSignUp: true,
      sendMagicLink: async ({ email, url }) => {
        void sendMagicLinkEmail({ to: email, url });
      },
    }),
    // nextCookies() MUST be the last plugin so it can flush Set-Cookie headers
    // written by every preceding plugin/handler in the Next.js response.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

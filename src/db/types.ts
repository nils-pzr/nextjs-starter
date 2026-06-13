import type {
  account,
  session,
  subscriptions,
  user,
  verification,
} from "./schema";
import type { subscriptionStatus } from "./schema/billing";

/**
 * Inferred row types from the Drizzle schema. Prefer these over hand-written
 * shapes so the types stay in lockstep with the tables.
 *
 * `$inferSelect` = a row as read from the DB (all defaults resolved).
 * `$inferInsert` = the shape accepted by `.insert()` (defaults optional).
 */
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

export type Session = typeof session.$inferSelect;
export type NewSession = typeof session.$inferInsert;

export type Account = typeof account.$inferSelect;
export type NewAccount = typeof account.$inferInsert;

export type Verification = typeof verification.$inferSelect;
export type NewVerification = typeof verification.$inferInsert;

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

/**
 * Stripe subscription status, derived from the `subscription_status` pg enum so
 * the union can never drift from the column definition.
 */
export type SubscriptionStatus = (typeof subscriptionStatus.enumValues)[number];

// Plan ids live in a single source of truth: `PlanId` in src/lib/billing/plans.ts.

import "server-only";

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import type { SubscriptionStatus } from "@/db/types";

import { PLAN_IDS, PLANS, type Plan, type PlanId } from "./plans";

/**
 * Feature gating + usage limits, derived entirely from the DB-cached
 * subscription row. Every function here is a single indexed read on the
 * `subscriptions` primary key — NO Stripe calls — so it's safe to use on hot
 * paths (page loads, API requests).
 */

/**
 * Subscription statuses that grant the paid plan. `active`/`trialing` are
 * clearly live; `past_due` keeps access during the dunning grace window rather
 * than yanking it the instant a renewal charge fails. Everything else
 * (canceled, unpaid, incomplete, paused, …) does NOT grant the plan.
 */
const LIVE_STATUSES: ReadonlySet<SubscriptionStatus> =
  new Set<SubscriptionStatus>(["active", "trialing", "past_due"]);

/** Numeric rank for plan comparisons (`requirePlan`). Higher = more access. */
const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  pro: 1,
  enterprise: 2,
};

/**
 * Resolve a user's effective plan from the cached subscription row.
 *
 * Returns `"free"` when there is no row, the status isn't live, or the cached
 * period has elapsed (a safety net in case a `deleted` webhook was missed —
 * an expired period never keeps a paid plan alive).
 */
export async function getUserPlan(userId: string): Promise<PlanId> {
  const row = await db.query.subscriptions.findFirst({
    where: eq(schema.subscriptions.userId, userId),
    columns: { plan: true, status: true, currentPeriodEnd: true },
  });

  if (!row) {
    return "free";
  }

  if (!LIVE_STATUSES.has(row.status)) {
    return "free";
  }

  if (row.currentPeriodEnd.getTime() <= Date.now()) {
    return "free";
  }

  return isPlanId(row.plan) ? row.plan : "free";
}

/** Narrow an arbitrary string (the DB `plan` column) to a known `PlanId`. */
function isPlanId(value: string): value is PlanId {
  return (PLAN_IDS as readonly string[]).includes(value);
}

/**
 * True when the user's effective plan is at least `min` (by rank).
 * e.g. `requirePlan(userId, "pro")` is satisfied by pro OR enterprise.
 */
export async function requirePlan(
  userId: string,
  min: PlanId,
): Promise<boolean> {
  const plan = await getUserPlan(userId);
  return PLAN_RANK[plan] >= PLAN_RANK[min];
}

/**
 * True when the user's effective plan unlocks `feature`. Unknown feature keys
 * resolve to `false`.
 */
export async function hasFeature(
  userId: string,
  feature: string,
): Promise<boolean> {
  const plan = await getUserPlan(userId);
  return PLANS[plan].features[feature] ?? false;
}

/** All numeric limit keys defined on a plan (`projects`, `seats`, …). */
export type LimitKey = keyof Plan["limits"];

/**
 * The numeric limit for `key` on the user's effective plan. `Infinity` means
 * unlimited.
 */
export async function getLimit(userId: string, key: LimitKey): Promise<number> {
  const plan = await getUserPlan(userId);
  return PLANS[plan].limits[key];
}

/**
 * Whether `currentUsage` is within the plan's limit for `key` (i.e. there is
 * room for at least one more). Use BEFORE creating the N+1th resource:
 * `if (!(await checkLimit(userId, "projects", count))) throw …`.
 */
export async function checkLimit(
  userId: string,
  key: LimitKey,
  currentUsage: number,
): Promise<boolean> {
  const limit = await getLimit(userId, key);
  return currentUsage < limit;
}

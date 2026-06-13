import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import type { NewSubscription, NewUser } from "@/db/types";

import {
  closeTestDb,
  getTestDb,
  hasTestDatabase,
  truncateAll,
} from "../helpers/db";

/**
 * Subscriptions upsert round-trip against a real Postgres.
 *
 * Mirrors the production conflict target (`userId` PK, full-state `onConflict
 * DoUpdate`) used by `upsertFromStripeSubscription`, verifying the DB-level
 * idempotency the webhook handler relies on. Skips cleanly without a DB.
 */

const suite = hasTestDatabase ? describe : describe.skip;

const USER: NewUser = {
  id: "user_int_1",
  name: "Integration User",
  email: "integration@example.com",
  emailVerified: true,
  stripeCustomerId: "cus_int_1",
};

function subscriptionRow(
  overrides: Partial<NewSubscription> = {},
): NewSubscription {
  return {
    userId: USER.id,
    stripeCustomerId: "cus_int_1",
    stripeSubscriptionId: "sub_int_1",
    stripePriceId: "price_pro_monthly",
    plan: "pro",
    interval: "monthly",
    status: "active",
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    cancelAtPeriodEnd: false,
    ...overrides,
  };
}

afterAll(async () => {
  await closeTestDb();
});

suite("subscriptions upsert round-trip", () => {
  beforeEach(async () => {
    await truncateAll();
    const db = getTestDb();
    await db.insert(schema.user).values(USER);
  });

  it("inserts then reads back a subscription row", async () => {
    const db = getTestDb();
    await db.insert(schema.subscriptions).values(subscriptionRow());

    const row = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.userId, USER.id),
    });

    expect(row).toBeDefined();
    expect(row?.plan).toBe("pro");
    expect(row?.interval).toBe("monthly");
    expect(row?.status).toBe("active");
    expect(row?.stripeSubscriptionId).toBe("sub_int_1");
  });

  it("upserts in place on the userId primary key (full-state convergence)", async () => {
    const db = getTestDb();

    await db.insert(schema.subscriptions).values(subscriptionRow());

    // Simulate an upgrade webhook arriving for the same user.
    const upgraded = subscriptionRow({
      stripePriceId: "price_enterprise_annual",
      plan: "enterprise",
      interval: "annual",
      status: "active",
    });
    await db
      .insert(schema.subscriptions)
      .values(upgraded)
      .onConflictDoUpdate({
        target: schema.subscriptions.userId,
        set: {
          stripePriceId: upgraded.stripePriceId,
          plan: upgraded.plan,
          interval: upgraded.interval,
          status: upgraded.status,
          currentPeriodEnd: upgraded.currentPeriodEnd,
          cancelAtPeriodEnd: upgraded.cancelAtPeriodEnd,
        },
      });

    const rows = await db.query.subscriptions.findMany({
      where: eq(schema.subscriptions.userId, USER.id),
    });

    // One user => exactly one row; the update mutated it rather than adding one.
    expect(rows).toHaveLength(1);
    expect(rows[0]?.plan).toBe("enterprise");
    expect(rows[0]?.interval).toBe("annual");
  });

  it("removes the row on delete, falling the user back to free", async () => {
    const db = getTestDb();
    await db.insert(schema.subscriptions).values(subscriptionRow());

    await db
      .delete(schema.subscriptions)
      .where(eq(schema.subscriptions.userId, USER.id));

    const row = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.userId, USER.id),
    });
    expect(row).toBeUndefined();
  });
});

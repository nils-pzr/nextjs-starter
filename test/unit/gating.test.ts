import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Subscription } from "@/db/types";

/**
 * Unit tests for `getUserPlan` — the hot-path plan resolver. We mock the only
 * IO it does (a single `db.query.subscriptions.findFirst`) so these stay pure
 * and DB-free, and assert the status/period logic that decides free vs. paid.
 */

// `server-only` is a build-time guard with no runtime export; stub it so the
// module imports under Node.
vi.mock("server-only", () => ({}));

// Mock the DB. `findFirst` is overridden per-test via the exported spy.
const findFirst = vi.fn();
vi.mock("@/db", () => ({
  db: {
    query: {
      subscriptions: {
        findFirst: (...args: unknown[]) => findFirst(...args),
      },
    },
  },
  schema: {
    subscriptions: { userId: "subscriptions.userId" },
  },
}));

// drizzle's `eq` is only used to build the where-clause object we never inspect.
vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ col, value }),
}));

import { getUserPlan } from "@/lib/billing/gating";

/** Minimal row matching the `columns` projection `getUserPlan` selects. */
type GatingRow = Pick<Subscription, "plan" | "status" | "currentPeriodEnd">;

function row(overrides: Partial<GatingRow> = {}): GatingRow {
  return {
    plan: "pro",
    status: "active",
    // One day in the future by default — a live, non-expired period.
    currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
    ...overrides,
  };
}

beforeEach(() => {
  findFirst.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("getUserPlan", () => {
  it("returns 'free' when the user has no subscription row", async () => {
    findFirst.mockResolvedValue(undefined);
    await expect(getUserPlan("user_1")).resolves.toBe("free");
  });

  it("returns the cached plan for an active, non-expired subscription", async () => {
    findFirst.mockResolvedValue(row({ plan: "pro", status: "active" }));
    await expect(getUserPlan("user_1")).resolves.toBe("pro");
  });

  it("honours trialing and past_due as live (grace) statuses", async () => {
    findFirst.mockResolvedValue(
      row({ plan: "enterprise", status: "trialing" }),
    );
    await expect(getUserPlan("user_1")).resolves.toBe("enterprise");

    findFirst.mockResolvedValue(row({ plan: "pro", status: "past_due" }));
    await expect(getUserPlan("user_1")).resolves.toBe("pro");
  });

  it("falls back to 'free' for non-live statuses (canceled/unpaid/...)", async () => {
    for (const status of [
      "canceled",
      "unpaid",
      "incomplete",
      "paused",
    ] as const) {
      findFirst.mockResolvedValue(row({ plan: "pro", status }));
      await expect(getUserPlan("user_1")).resolves.toBe("free");
    }
  });

  it("falls back to 'free' when the cached period has already elapsed", async () => {
    findFirst.mockResolvedValue(
      row({
        plan: "pro",
        status: "active",
        currentPeriodEnd: new Date(Date.now() - 1000),
      }),
    );
    await expect(getUserPlan("user_1")).resolves.toBe("free");
  });

  it("falls back to 'free' when the cached plan string is unknown", async () => {
    findFirst.mockResolvedValue(row({ plan: "legacy_gold", status: "active" }));
    await expect(getUserPlan("user_1")).resolves.toBe("free");
  });
});

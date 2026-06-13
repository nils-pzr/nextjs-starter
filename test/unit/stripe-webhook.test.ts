import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Offline, deterministic tests for `handleStripeEvent`.
 *
 * Strategy: mock every IO boundary (`@/db`, the subscription mappers, Stripe,
 * email, logging, `server-only`) and feed static fixtures captured from real
 * Stripe payloads. We assert that the handler dispatches the right mapper for
 * each event type and that the atomic insert-first idempotency claim makes an
 * already-claimed event a no-op. No DB, no network.
 */

// ── Mocks (must be declared before importing the module under test) ─────────
vi.mock("server-only", () => ({}));

vi.mock("drizzle-orm", () => ({
  eq: (col: unknown, value: unknown) => ({ col, value }),
}));

const userFindFirst = vi.fn();
const subscriptionsFindFirst = vi.fn();
// Idempotency claim: db.insert(...).values(...).onConflictDoNothing().returning()
// resolves to a non-empty array when THIS call won the claim, [] when the event
// was already claimed by a concurrent/earlier delivery.
const insertValues = vi.fn();
const claimReturning = vi.fn();
const deleteWhere = vi.fn().mockResolvedValue(undefined);

vi.mock("@/db", () => ({
  db: {
    query: {
      user: { findFirst: (...args: unknown[]) => userFindFirst(...args) },
      subscriptions: {
        findFirst: (...args: unknown[]) => subscriptionsFindFirst(...args),
      },
    },
    insert: () => ({
      values: (...args: unknown[]) => {
        insertValues(...args);
        return {
          onConflictDoNothing: () => ({
            returning: (...r: unknown[]) => claimReturning(...r),
          }),
        };
      },
    }),
    delete: () => ({ where: (...args: unknown[]) => deleteWhere(...args) }),
  },
  schema: {
    processedWebhookEvents: { id: "processed.id" },
    subscriptions: { userId: "subscriptions.userId" },
    user: { id: "user.id" },
  },
}));

const syncSubscription = vi.fn().mockResolvedValue("user_test_1");
const deleteSubscription = vi.fn().mockResolvedValue("user_test_1");

vi.mock("@/lib/billing/subscription", () => ({
  syncSubscription: (...args: unknown[]) => syncSubscription(...args),
  deleteSubscription: (...args: unknown[]) => deleteSubscription(...args),
}));

vi.mock("@/lib/billing/stripe", () => ({
  stripe: { subscriptions: { retrieve: vi.fn() } },
}));

vi.mock("@/lib/email", () => ({
  sendBillingNotificationEmail: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { handleStripeEvent } from "@/lib/billing/events";

// ── Fixture loading ─────────────────────────────────────────────────────────
function fixture(name: string): Stripe.Event {
  const path = fileURLToPath(
    new URL(`../fixtures/stripe/${name}.json`, import.meta.url),
  );
  return JSON.parse(readFileSync(path, "utf8")) as Stripe.Event;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Default: this delivery WINS the idempotency claim (returns a row), and the
  // notification lookups find nothing (best-effort email short-circuits).
  claimReturning.mockResolvedValue([{ id: "claimed" }]);
  userFindFirst.mockResolvedValue(undefined);
  subscriptionsFindFirst.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handleStripeEvent dispatch", () => {
  it("checkout.session.completed -> syncSubscription with the session's subscription id (no double-notify)", async () => {
    await handleStripeEvent(fixture("checkout.session.completed"));

    expect(syncSubscription).toHaveBeenCalledExactlyOnceWith("sub_test_123");
    expect(deleteSubscription).not.toHaveBeenCalled();
  });

  it("customer.subscription.updated -> re-syncs from Stripe by id (avoids stale-snapshot overwrite)", async () => {
    const event = fixture("customer.subscription.updated");
    const sub = event.data.object as Stripe.Subscription;

    await handleStripeEvent(event);

    // Re-fetch by id rather than projecting the embedded snapshot.
    expect(syncSubscription).toHaveBeenCalledExactlyOnceWith(sub.id);
    expect(deleteSubscription).not.toHaveBeenCalled();
  });

  it("customer.subscription.deleted -> deleteSubscription with the subscription object", async () => {
    const event = fixture("customer.subscription.deleted");

    await handleStripeEvent(event);

    expect(deleteSubscription).toHaveBeenCalledExactlyOnceWith(
      event.data.object,
    );
    expect(syncSubscription).not.toHaveBeenCalled();
  });

  it("invoice.payment_failed -> re-syncs the linked subscription id", async () => {
    await handleStripeEvent(fixture("invoice.payment_failed"));

    expect(syncSubscription).toHaveBeenCalledExactlyOnceWith("sub_test_123");
  });

  it("claims the event (insert-first) before dispatching", async () => {
    const event = fixture("customer.subscription.updated");

    await handleStripeEvent(event);

    expect(insertValues).toHaveBeenCalledExactlyOnceWith({
      id: event.id,
      type: event.type,
    });
    expect(claimReturning).toHaveBeenCalledOnce();
  });
});

describe("handleStripeEvent idempotency", () => {
  it("is a no-op when the event was already claimed (empty returning)", async () => {
    claimReturning.mockResolvedValue([]); // a concurrent/earlier delivery won

    await handleStripeEvent(fixture("customer.subscription.updated"));

    // The claim was attempted, but no work ran.
    expect(insertValues).toHaveBeenCalledOnce();
    expect(syncSubscription).not.toHaveBeenCalled();
    expect(deleteSubscription).not.toHaveBeenCalled();
  });

  it("releases the claim and rethrows when the handler fails (so Stripe retries)", async () => {
    const boom = new Error("downstream failure");
    syncSubscription.mockRejectedValueOnce(boom);

    await expect(
      handleStripeEvent(fixture("customer.subscription.updated")),
    ).rejects.toThrow(boom);

    // The claim row is deleted so a retry can re-process the event.
    expect(deleteWhere).toHaveBeenCalledOnce();
  });

  it("ignores unhandled event types without claiming or dispatching", async () => {
    const unhandled = {
      id: "evt_ping_1",
      type: "ping",
      data: { object: {} },
    } as unknown as Stripe.Event;

    await handleStripeEvent(unhandled);

    expect(insertValues).not.toHaveBeenCalled();
    expect(syncSubscription).not.toHaveBeenCalled();
  });
});

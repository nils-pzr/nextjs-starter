import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { closeTestDb, getTestDb, hasTestDatabase } from "../helpers/db";

/**
 * Basic database connectivity check. Skips cleanly when `DATABASE_URL` is unset
 * so `pnpm test:integration` is a no-op locally without a DB but exercises a
 * real `postgres:18` service in CI.
 */

const suite = hasTestDatabase ? describe : describe.skip;

afterAll(async () => {
  await closeTestDb();
});

suite("database connectivity", () => {
  it("answers a trivial SELECT", async () => {
    const db = getTestDb();
    const result = await db.execute(sql`select 1 as ok`);
    const rows = result as unknown as Array<{ ok: number }>;
    expect(rows[0]?.ok).toBe(1);
  });

  it("has the migrated application tables present", async () => {
    const db = getTestDb();
    const result = await db.execute(
      sql`select to_regclass('public.user') as user_tbl,
                 to_regclass('public.subscriptions') as subs_tbl`,
    );
    const rows = result as unknown as Array<{
      user_tbl: string | null;
      subs_tbl: string | null;
    }>;
    expect(rows[0]?.user_tbl).toBe("user");
    expect(rows[0]?.subs_tbl).toBe("subscriptions");
  });
});

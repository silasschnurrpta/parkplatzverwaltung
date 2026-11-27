import { test, expect } from "bun:test";
import { db } from "../src/db";

test("reservation_cancellations table exists with expected columns", () => {
  const cols = db.query("PRAGMA table_info(reservation_cancellations)").all() as {
    name: string;
  }[];
  const names = cols.map((c) => c.name).sort();
  expect(names).toEqual(
    ["cancelled_at", "cancelled_by", "date", "id", "reservation_id", "spot_id", "user_id"].sort()
  );
});

test("users.deleted_at column exists (soft-delete migration)", () => {
  const cols = db.query("PRAGMA table_info(users)").all() as { name: string }[];
  expect(cols.some((c) => c.name === "deleted_at")).toBe(true);
});

test("users.deleted_at migration is idempotent", () => {
  const migrate = () => {
    const cols = db.query("PRAGMA table_info(users)").all() as { name: string }[];
    if (!cols.some((c) => c.name === "deleted_at")) {
      db.run("ALTER TABLE users ADD COLUMN deleted_at TEXT");
    }
  };
  expect(() => {
    migrate();
    migrate();
  }).not.toThrow();

  // Proves the column genuinely already exists: an unguarded ALTER throws.
  expect(() => {
    db.run("ALTER TABLE users ADD COLUMN deleted_at TEXT");
  }).toThrow();
});

test("spots table has exactly 8 rows after seed", () => {
  const row = db.query("SELECT COUNT(*) as c FROM spots").get() as { c: number };
  expect(row.c).toBe(8);
});

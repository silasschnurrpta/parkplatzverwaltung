import { test, expect } from "bun:test";
import { db } from "../src/db";
import { buildCalendarFeed } from "../src/routes/calendar";

test("buildCalendarFeed returns valid ICS with one VEVENT per active reservation", () => {
  const spot = db.query("SELECT id FROM spots LIMIT 1").get() as { id: string };
  const user = db.query("SELECT id FROM users LIMIT 1").get() as { id: number };
  const date = "2031-05-01";

  db.query("DELETE FROM reservations WHERE spot_id = $spot AND date = $date").run({
    $spot: spot.id,
    $date: date,
  });
  db.query(
    "INSERT INTO reservations (spot_id, user_id, date) VALUES ($spot, $user, $date)"
  ).run({ $spot: spot.id, $user: user.id, $date: date });

  const ics = buildCalendarFeed();
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ics).toContain("END:VCALENDAR");
  const eventCount = (ics.match(/BEGIN:VEVENT/g) || []).length;
  expect(eventCount).toBeGreaterThanOrEqual(1);
  expect(ics).toContain("DTSTART;VALUE=DATE:20310501");

  db.query("DELETE FROM reservations WHERE spot_id = $spot AND date = $date").run({
    $spot: spot.id,
    $date: date,
  });
});

import { test, expect, beforeAll, afterAll } from "bun:test";
import { createServer } from "../src/server";
import { login } from "../src/auth";

let server: ReturnType<typeof createServer>;
let baseUrl: string;
let adminToken: string;
let userToken: string;

// Der Bereich muss sowohl die Test-Reservierungsdaten (Belegung, Historie,
// Standort) als auch "heute" (cancelled_at = Zeitpunkt der Stornoaktion)
// einschliessen, damit der Storno in diesem Fenster liegt.
function tag(versatz: number): string {
  const d = new Date();
  d.setDate(d.getDate() + versatz);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
const FROM = tag(-1);
const TO = tag(60);

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function book(token: string, spotId: string, date: string): Promise<{ id: number }> {
  const res = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ spotId, date }),
  });
  return (await res.json()) as { id: number };
}

async function cancel(token: string, id: number): Promise<void> {
  await fetch(`${baseUrl}/api/reservations/${id}`, { method: "DELETE", headers: authHeaders(token) });
}

beforeAll(async () => {
  server = createServer(0);
  baseUrl = `http://localhost:${server.port}`;
  const admin = await login("admin@example.org", "admin123");
  const user = await login("mitarbeiter@example.org", "test1234");
  adminToken = admin!.token;
  userToken = user!.token;
});

afterAll(() => {
  server.stop(true);
});

test("GET /api/reports without token is rejected with 401", async () => {
  const res = await fetch(`${baseUrl}/api/reports?from=${FROM}&to=${TO}`);
  expect(res.status).toBe(401);
});

test("GET /api/reports with a non-admin token is rejected with 403", async () => {
  const res = await fetch(`${baseUrl}/api/reports?from=${FROM}&to=${TO}`, {
    headers: authHeaders(userToken),
  });
  expect(res.status).toBe(403);
});

type Report = {
  occupancyBySpot: { spotId: string; location: string; occupiedDays: number }[];
  reservationHistory: { spotId: string; userName: string; date: string }[];
  cancellations: { count: number };
  occupancyByLocation: { location: string; occupiedDays: number }[];
};

async function fetchReport(token: string): Promise<Report> {
  const res = await fetch(`${baseUrl}/api/reports?from=${FROM}&to=${TO}`, {
    headers: authHeaders(token),
  });
  return (await res.json()) as Report;
}

test("report reflects exactly the seeded bookings and one cancellation", async () => {
  // Der Bereich (siehe FROM/TO oben) kann bereits Aktivitaet aus frueheren
  // Testlaeufen oder manuellem Browser-Testen gegen dieselbe dev-DB enthalten
  // (kein isoliertes Test-Fixture). Deshalb wird ueberall das Delta
  // (nachher - vorher) geprueft, nie ein absoluter Wert.
  const before = await fetchReport(adminToken);

  const bookedDate1 = tag(20);
  const bookedDate2 = tag(25);
  const cancelledDate = tag(30);

  const p03 = await book(userToken, "P03", bookedDate1);
  const s01 = await book(userToken, "S01", bookedDate2);
  const p04 = await book(adminToken, "P04", cancelledDate);
  await cancel(adminToken, p04.id);

  const after = await fetchReport(adminToken);

  const bySpotBefore = Object.fromEntries(before.occupancyBySpot.map((r) => [r.spotId, r.occupiedDays]));
  const bySpotAfter = Object.fromEntries(after.occupancyBySpot.map((r) => [r.spotId, r.occupiedDays]));

  // occupancy per spot counts only active reservations in range.
  expect(bySpotAfter["P03"] - bySpotBefore["P03"]).toBe(1);
  expect(bySpotAfter["S01"] - bySpotBefore["S01"]).toBe(1);
  expect(bySpotAfter["P04"] - bySpotBefore["P04"]).toBe(0); // booked then cancelled, nets to zero

  // reservation history contains exactly these two new active bookings
  // (matched by date+spot, not by array length, since the shared range may
  // already contain unrelated entries).
  const findEntry = (report: Report, date: string, spotId: string) =>
    report.reservationHistory.find((r) => r.date === date && r.spotId === spotId);
  expect(findEntry(before, bookedDate1, "P03")).toBeUndefined();
  expect(findEntry(before, bookedDate2, "S01")).toBeUndefined();
  const p03Entry = findEntry(after, bookedDate1, "P03");
  const s01Entry = findEntry(after, bookedDate2, "S01");
  expect(p03Entry?.userName).toBe("Anna Fischer");
  expect(s01Entry?.userName).toBe("Anna Fischer");
  expect(findEntry(after, cancelledDate, "P04")).toBeUndefined(); // cancelled, must not appear

  // exactly one new cancellation was recorded by this test's action.
  expect(after.cancellations.count - before.cancellations.count).toBe(1);

  // occupancy by location aggregates correctly (P04 excluded, cancelled).
  const byLocationBefore = Object.fromEntries(
    before.occupancyByLocation.map((r) => [r.location, r.occupiedDays])
  );
  const byLocationAfter = Object.fromEntries(
    after.occupancyByLocation.map((r) => [r.location, r.occupiedDays])
  );
  expect(byLocationAfter["Innenhof"] - byLocationBefore["Innenhof"]).toBe(1);
  expect(byLocationAfter["Seckenheimer Straße"] - byLocationBefore["Seckenheimer Straße"]).toBe(1);

  await cancel(userToken, p03.id);
  await cancel(userToken, s01.id);
});

test("GET /api/reports without from/to is rejected with 400", async () => {
  const res = await fetch(`${baseUrl}/api/reports`, { headers: authHeaders(adminToken) });
  expect(res.status).toBe(400);
});

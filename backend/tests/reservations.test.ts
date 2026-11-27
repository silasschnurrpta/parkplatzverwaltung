import { test, expect, beforeAll, afterAll } from "bun:test";
import { createServer } from "../src/server";
import { login } from "../src/auth";
import { db } from "../src/db";

let server: ReturnType<typeof createServer>;
let baseUrl: string;
let adminToken: string;
let userToken: string;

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

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

test("GET /api/spots without token is rejected with 401", async () => {
  const res = await fetch(`${baseUrl}/api/spots?date=2030-01-01`);
  expect(res.status).toBe(401);
});

test("reserving a free spot marks it occupied with holder name", async () => {
  const date = "2030-02-01";
  const res = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "P03", date }),
  });
  expect(res.status).toBe(201);

  const spotsRes = await fetch(`${baseUrl}/api/spots?date=${date}`, {
    headers: authHeaders(userToken),
  });
  const spots = (await spotsRes.json()) as any[];
  const p03 = spots.find((s) => s.id === "P03");
  expect(p03.status).toBe("occupied");
  expect(p03.holderName).toBe("Anna Fischer");

  await fetch(`${baseUrl}/api/reservations/${p03.reservationId}`, {
    method: "DELETE",
    headers: authHeaders(userToken),
  });
});

test("GET /api/spots marks isOwnReservation true for owner, false for other users", async () => {
  const date = "2030-02-07";
  const create = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "P03", date }),
  });
  expect(create.status).toBe(201);
  const created = (await create.json()) as { id: number };

  const ownSpotsRes = await fetch(`${baseUrl}/api/spots?date=${date}`, {
    headers: authHeaders(userToken),
  });
  const ownSpots = (await ownSpotsRes.json()) as any[];
  const ownP03 = ownSpots.find((s) => s.id === "P03");
  expect(ownP03.isOwnReservation).toBe(true);

  const otherSpotsRes = await fetch(`${baseUrl}/api/spots?date=${date}`, {
    headers: authHeaders(adminToken),
  });
  const otherSpots = (await otherSpotsRes.json()) as any[];
  const otherP03 = otherSpots.find((s) => s.id === "P03");
  expect(otherP03.isOwnReservation).toBe(false);

  await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(userToken),
  });
});

test("double booking the same spot/date is rejected with 409", async () => {
  const date = "2030-02-02";
  const first = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "P04", date }),
  });
  expect(first.status).toBe(201);
  const firstBody = (await first.json()) as { id: number };

  const second = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "P04", date }),
  });
  expect(second.status).toBe(409);

  await fetch(`${baseUrl}/api/reservations/${firstBody.id}`, {
    method: "DELETE",
    headers: authHeaders(userToken),
  });
});

test("cancelling own reservation frees the spot immediately", async () => {
  const date = "2030-02-03";
  const create = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "P05", date }),
  });
  const created = (await create.json()) as { id: number };

  const del = await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(userToken),
  });
  expect(del.status).toBe(204);

  const spotsRes = await fetch(`${baseUrl}/api/spots?date=${date}`, {
    headers: authHeaders(userToken),
  });
  const spots = (await spotsRes.json()) as any[];
  const p05 = spots.find((s) => s.id === "P05");
  expect(p05.status).toBe("free");
});

test("a normal user cannot cancel someone else's reservation (403)", async () => {
  const date = "2030-02-04";
  const create = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(adminToken),
    body: JSON.stringify({ spotId: "P06", date }),
  });
  const created = (await create.json()) as { id: number };

  const del = await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(userToken),
  });
  expect(del.status).toBe(403);

  await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(adminToken),
  });
});

test("an admin can cancel someone else's reservation", async () => {
  const date = "2030-02-05";
  const create = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "S01", date }),
  });
  const created = (await create.json()) as { id: number };

  const del = await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(adminToken),
  });
  expect(del.status).toBe(204);
});

test("cancelling writes exactly one reservation_cancellations row, cancelled_by tracks the actor", async () => {
  const date = "2030-02-06";
  const create = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: authHeaders(userToken),
    body: JSON.stringify({ spotId: "S02", date }),
  });
  const created = (await create.json()) as { id: number };

  const userRow = db.query("SELECT id FROM users WHERE email = $email").get({
    $email: "mitarbeiter@example.org",
  }) as { id: number };
  const adminRow = db.query("SELECT id FROM users WHERE email = $email").get({
    $email: "admin@example.org",
  }) as { id: number };

  const del = await fetch(`${baseUrl}/api/reservations/${created.id}`, {
    method: "DELETE",
    headers: authHeaders(adminToken),
  });
  expect(del.status).toBe(204);

  const rows = db
    .query("SELECT * FROM reservation_cancellations WHERE reservation_id = $id")
    .all({ $id: created.id }) as {
    spot_id: string;
    user_id: number;
    cancelled_by: number;
    date: string;
  }[];

  expect(rows.length).toBe(1);
  expect(rows[0].spot_id).toBe("S02");
  expect(rows[0].date).toBe(date);
  expect(rows[0].user_id).toBe(userRow.id);
  expect(rows[0].cancelled_by).toBe(adminRow.id);
  expect(rows[0].cancelled_by).not.toBe(rows[0].user_id);

  const stillExists = db.query("SELECT id FROM reservations WHERE id = $id").get({
    $id: created.id,
  });
  expect(stillExists).toBeNull();
});

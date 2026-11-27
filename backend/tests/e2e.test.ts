import { test, expect, beforeAll, afterAll } from "bun:test";
import { createServer } from "../src/server";

let server: ReturnType<typeof createServer>;
let baseUrl: string;

beforeAll(() => {
  server = createServer(0);
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

test("End-to-end: Login, Buchen, Doppelbuchung, Stornieren, Rechte, ICS-Feed", async () => {
  const date = "2033-07-14";

  // no reservation actions without login
  const unauth = await fetch(`${baseUrl}/api/spots?date=${date}`);
  expect(unauth.status).toBe(401);

  // Login as the regular user and the admin
  const userLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "mitarbeiter@example.org", password: "test1234" }),
  });
  expect(userLogin.status).toBe(200);
  const { token: userToken } = (await userLogin.json()) as { token: string };

  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@example.org", password: "admin123" }),
  });
  expect(adminLogin.status).toBe(200);
  const { token: adminToken } = (await adminLogin.json()) as { token: string };

  const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  });

  // reserving a free spot marks it occupied with holder name
  const book = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: headers(userToken),
    body: JSON.stringify({ spotId: "S03", date }),
  });
  expect(book.status).toBe(201);
  const reservation = (await book.json()) as { id: number };

  const spotsAfterBook = (await (
    await fetch(`${baseUrl}/api/spots?date=${date}`, { headers: headers(userToken) })
  ).json()) as any[];
  const s03 = spotsAfterBook.find((s) => s.id === "S03");
  expect(s03.status).toBe("occupied");
  expect(s03.holderName).toBe("Anna Fischer");

  // double booking the same spot/date is rejected
  const conflict = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: headers(userToken),
    body: JSON.stringify({ spotId: "S03", date }),
  });
  expect(conflict.status).toBe(409);

  // owner cancels own reservation, spot is immediately free again
  const ownCancel = await fetch(`${baseUrl}/api/reservations/${reservation.id}`, {
    method: "DELETE",
    headers: headers(userToken),
  });
  expect(ownCancel.status).toBe(204);

  const spotsAfterCancel = (await (
    await fetch(`${baseUrl}/api/spots?date=${date}`, { headers: headers(userToken) })
  ).json()) as any[];
  expect(spotsAfterCancel.find((s) => s.id === "S03").status).toBe("free");

  // ICS feed is valid text/calendar
  const bookForIcs = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: headers(userToken),
    body: JSON.stringify({ spotId: "S03", date }),
  });
  const forIcs = (await bookForIcs.json()) as { id: number };

  const icsRes = await fetch(`${baseUrl}/api/calendar.ics`);
  expect(icsRes.status).toBe(200);
  expect(icsRes.headers.get("content-type")).toContain("text/calendar");
  const icsBody = await icsRes.text();
  expect(icsBody).toContain("BEGIN:VCALENDAR");
  expect(icsBody).toContain("BEGIN:VEVENT");

  // cleanup
  await fetch(`${baseUrl}/api/reservations/${forIcs.id}`, {
    method: "DELETE",
    headers: headers(adminToken),
  });
});

test("non-owner non-admin is forbidden, admin override succeeds", async () => {
  const date = "2033-07-15";
  const userLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "mitarbeiter@example.org", password: "test1234" }),
  });
  const { token: userToken } = (await userLogin.json()) as { token: string };

  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@example.org", password: "admin123" }),
  });
  const { token: adminToken } = (await adminLogin.json()) as { token: string };

  const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  });

  const book = await fetch(`${baseUrl}/api/reservations`, {
    method: "POST",
    headers: headers(adminToken),
    body: JSON.stringify({ spotId: "S04", date }),
  });
  const reservation = (await book.json()) as { id: number };

  // the regular user does not own this reservation and is not admin -> 403
  const forbidden = await fetch(`${baseUrl}/api/reservations/${reservation.id}`, {
    method: "DELETE",
    headers: headers(userToken),
  });
  expect(forbidden.status).toBe(403);

  // admin can cancel it
  const adminCancel = await fetch(`${baseUrl}/api/reservations/${reservation.id}`, {
    method: "DELETE",
    headers: headers(adminToken),
  });
  expect(adminCancel.status).toBe(204);
});

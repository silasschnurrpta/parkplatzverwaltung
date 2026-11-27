import { test, expect, beforeAll, afterAll } from "bun:test";
import { createServer } from "../src/server";
import { login } from "../src/auth";
import { db } from "../src/db";
import { createUser, deleteUser } from "../src/routes/users";

let server: ReturnType<typeof createServer>;
let baseUrl: string;
let adminToken: string;
let userToken: string;

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function createTestUser(
  token: string,
  body: { email: string; name: string; isAdmin?: boolean }
) {
  const res = await fetch(`${baseUrl}/api/users`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

function cleanupUser(email: string) {
  db.query("DELETE FROM users WHERE email = $email").run({ $email: email });
}

async function deleteViaApi(token: string, id: number) {
  const res = await fetch(`${baseUrl}/api/users/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  const body = res.status === 204 ? null : ((await res.json()) as any);
  return { status: res.status, body };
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

test("POST /api/users without token is rejected with 401", async () => {
  const res = await fetch(`${baseUrl}/api/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "x@example.org", name: "X" }),
  });
  expect(res.status).toBe(401);
});

test("POST /api/users with a non-admin token is rejected with 403", async () => {
  const { status } = await createTestUser(userToken, { email: "x@example.org", name: "X" });
  expect(status).toBe(403);
});

test("creating a user returns a usable account whose password is stored only as a hash", async () => {
  const email = "t005-new-employee@example.org";
  cleanupUser(email);

  const { status, body } = await createTestUser(adminToken, { email, name: "Neue Person" });
  expect(status).toBe(201);
  expect(body.user.email).toBe(email);
  expect(typeof body.generatedPassword).toBe("string");
  expect(body.generatedPassword.length).toBeGreaterThan(0);

  // the generated password actually logs the new account in.
  const loginResult = await login(email, body.generatedPassword);
  expect(loginResult).not.toBeNull();
  expect(loginResult!.user.email).toBe(email);

  // only a hash is stored, never the plaintext password.
  const row = db.query("SELECT password_hash FROM users WHERE email = $email").get({
    $email: email,
  }) as { password_hash: string };
  expect(row.password_hash).not.toBe(body.generatedPassword);
  const verified = await Bun.password.verify(body.generatedPassword, row.password_hash);
  expect(verified).toBe(true);

  cleanupUser(email);
});

test("mailSent is true when the mail provider accepts the send", async () => {
  // Direkter Aufruf von createUser() statt ueber HTTP: createServer() laeuft im
  // selben Prozess wie dieser Test, ein global.fetch-Stub wuerde sonst auch den
  // lokalen HTTP-Client-Aufruf an baseUrl abfangen, nicht nur den ausgehenden
  // Resend-Call innerhalb des Servers.
  const email = "t005-mail-success@example.org";
  cleanupUser(email);

  const originalFetch = global.fetch;
  const originalKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test-key";
  // @ts-expect-error - intentional test override, only affects this test
  global.fetch = async () => new Response(JSON.stringify({ id: "test" }), { status: 200 });

  const result = await createUser(email, "Mail Erfolg", false);

  global.fetch = originalFetch;
  if (originalKey) process.env.RESEND_API_KEY = originalKey;
  else delete process.env.RESEND_API_KEY;

  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.mailSent).toBe(true);
  }

  cleanupUser(email);
});

test("account stays usable and mailSent is false when the mail provider rejects the send", async () => {
  const email = "t005-mail-fail@example.org";
  cleanupUser(email);

  // Resend-Testmodus liefert in dieser Umgebung real ein 403 fuer jede Adresse
  // ausser der verifizierten Konto-Adresse -
  // kein Mock noetig, der erwartete Fehlschlag ist bereits das echte Verhalten.
  const { status, body } = await createTestUser(adminToken, { email, name: "Mail Fehlschlag" });

  expect(status).toBe(201); // account creation itself must not fail
  expect(body.mailSent).toBe(false);

  const loginResult = await login(email, body.generatedPassword);
  expect(loginResult).not.toBeNull();

  cleanupUser(email);
});

test("creating a user with an already-registered email is rejected with 409", async () => {
  const { status } = await createTestUser(adminToken, {
    email: "admin@example.org",
    name: "Duplikat",
  });
  expect(status).toBe(409);
});

test("two near-simultaneous creates with the same new email: exactly one succeeds, the other gets 409 (no crash)", async () => {
  const email = "t005-race@example.org";
  cleanupUser(email);

  const [a, b] = await Promise.all([
    createTestUser(adminToken, { email, name: "Race A" }),
    createTestUser(adminToken, { email, name: "Race B" }),
  ]);
  const statuses = [a.status, b.status].sort();
  expect(statuses).toEqual([201, 409]);

  const rows = db.query("SELECT id FROM users WHERE email = $email").all({ $email: email });
  expect(rows.length).toBe(1);

  cleanupUser(email);
});

test("GET /api/users without token is rejected with 401", async () => {
  const res = await fetch(`${baseUrl}/api/users`);
  expect(res.status).toBe(401);
});

test("GET /api/users with a non-admin token is rejected with 403", async () => {
  const res = await fetch(`${baseUrl}/api/users`, { headers: authHeaders(userToken) });
  expect(res.status).toBe(403);
});

test("GET /api/users with an admin token lists existing, non-deleted users", async () => {
  const res = await fetch(`${baseUrl}/api/users`, { headers: authHeaders(adminToken) });
  expect(res.status).toBe(200);
  const users = (await res.json()) as { email: string }[];
  expect(users.some((u) => u.email === "admin@example.org")).toBe(true);
});

test("deleting an unburdened user disables login but preserves their name in past reservation rows", async () => {
  const email = "t006-deletable@example.org";
  cleanupUser(email);
  const { body: created } = await createTestUser(adminToken, { email, name: "Wird Geloescht" });

  // Vergangene Reservierung direkt einfuegen (die Regel gilt fuer bereits
  // vergangene Buchungen, unabhaengig davon, wie sie entstanden sind).
  db.query(
    "INSERT INTO reservations (spot_id, user_id, date) VALUES ('P05', $userId, '2020-01-01')"
  ).run({ $userId: created.user.id });

  const del = await deleteViaApi(adminToken, created.user.id);
  expect(del.status).toBe(204);

  const loginResult = await login(email, created.generatedPassword);
  expect(loginResult).toBeNull();

  const row = db
    .query(
      `SELECT u.name as name FROM reservations r JOIN users u ON u.id = r.user_id
       WHERE r.spot_id = 'P05' AND r.date = '2020-01-01'`
    )
    .get() as { name: string } | null;
  expect(row?.name).toBe("Wird Geloescht");

  db.query("DELETE FROM reservations WHERE spot_id = 'P05' AND date = '2020-01-01'").run();
  cleanupUser(email);
});

test("deleting a user with an upcoming reservation is blocked and names the reservation", async () => {
  const email = "t006-has-upcoming@example.org";
  cleanupUser(email);
  const { body: created } = await createTestUser(adminToken, { email, name: "Hat Termin" });

  const future = "2099-06-15";
  db.query(
    "INSERT INTO reservations (spot_id, user_id, date) VALUES ('S03', $userId, $date)"
  ).run({ $userId: created.user.id, $date: future });

  const del = await deleteViaApi(adminToken, created.user.id);
  expect(del.status).toBe(409);
  expect(del.body.blockingReservations).toContainEqual({ spotId: "S03", date: future });

  db.query("DELETE FROM reservations WHERE spot_id = 'S03' AND date = $date").run({ $date: future });
  const del2 = await deleteViaApi(adminToken, created.user.id);
  expect(del2.status).toBe(204);
  cleanupUser(email);
});

test("an admin cannot delete their own account", async () => {
  const adminPayload = await login("admin@example.org", "admin123");
  const del = await deleteViaApi(adminToken, adminPayload!.user.id);
  expect(del.status).toBe(403);
});

test("the last remaining admin cannot be deleted", () => {
  // deleteUser() direkt aufgerufen: der HTTP-Layer verlangt, dass der
  // anfragende Nutzer selbst Admin ist (server.ts-Gate) - existierten zwei
  // *echte* Admins, waere die Loeschung des einen ohnehin unbedenklich (der
  // andere bleibt uebrig). Die "letzter Admin"-Regel schuetzt exakt den Fall,
  // in dem nur noch ein Admin-Datensatz existiert - unabhaengig davon, wer die
  // Anfrage stellt, testet dieser Aufruf genau diese Kernregel.
  const admin = db.query("SELECT id FROM users WHERE email = 'admin@example.org'").get() as {
    id: number;
  };
  const otherUser = db
    .query("SELECT id FROM users WHERE email = 'mitarbeiter@example.org'")
    .get() as { id: number };

  const result = deleteUser(admin.id, otherUser.id);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.status).toBe(403);
  }
});

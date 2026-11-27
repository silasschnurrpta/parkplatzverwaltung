import { test, expect } from "bun:test";
import { login, signToken, verifyToken, generatePassword } from "../src/auth";
import { db } from "../src/db";

test("valid credentials return a token that verifies", async () => {
  const result = await login("admin@example.org", "admin123");
  expect(result).not.toBeNull();

  const payload = await verifyToken(result!.token);
  expect(payload).not.toBeNull();
  expect(payload!.email).toBe("admin@example.org");
  expect(payload!.isAdmin).toBe(true);
});

test("wrong password returns null", async () => {
  const result = await login("admin@example.org", "wrong-password");
  expect(result).toBeNull();
});

test("unknown email returns null", async () => {
  const result = await login("nobody@example.org", "whatever");
  expect(result).toBeNull();
});

test("soft-deleted user cannot log in even with the correct password", async () => {
  const email = "soft-deleted-test@example.org";
  const password = "irrelevant-pw-123";
  db.query("DELETE FROM users WHERE email = $email").run({ $email: email });
  const hash = await Bun.password.hash(password);
  db.query(
    `INSERT INTO users (email, password_hash, name, is_admin, deleted_at)
     VALUES ($email, $hash, $name, 0, datetime('now'))`
  ).run({ $email: email, $hash: hash, $name: "Soft Deleted Test User" });

  const result = await login(email, password);
  expect(result).toBeNull();

  db.query("DELETE FROM users WHERE email = $email").run({ $email: email });
});

test("generatePassword returns the requested length from the safe alphabet", () => {
  const password = generatePassword(16);
  expect(password.length).toBe(16);
  expect(password).toMatch(/^[A-Za-z0-9]+$/);
  expect(password).not.toMatch(/[0O1lI]/);
});

test("generatePassword is different on successive calls", () => {
  const a = generatePassword(16);
  const b = generatePassword(16);
  expect(a).not.toBe(b);
});

test("tampered token is rejected", async () => {
  const token = await signToken({ sub: 1, email: "x@example.org", name: "X", isAdmin: false });
  const tampered = token.slice(0, -2) + "zz";
  const payload = await verifyToken(tampered);
  expect(payload).toBeNull();
});

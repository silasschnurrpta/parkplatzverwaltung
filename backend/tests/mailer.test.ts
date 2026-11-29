import { test, expect, spyOn } from "bun:test";
import {
  buildConfirmationEmail,
  sendReservationConfirmation,
  buildWelcomeEmail,
  sendWelcomeEmail,
} from "../src/mailer";

test("buildConfirmationEmail returns correct payload", () => {
  const email = buildConfirmationEmail("user@example.org", "Max Mustermann", "P05", "2026-09-10");
  expect(email.to).toBe("user@example.org");
  expect(email.subject).toContain("P05");
  expect(email.subject).toContain("2026-09-10");
  expect(email.html).toContain("Max Mustermann");
  expect(email.html).toContain("P05");
  expect(email.html).toContain("2026-09-10");
});

test("sendReservationConfirmation does not throw when API key is missing", async () => {
  const original = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;

  await expect(
    sendReservationConfirmation("user@example.org", "Max", "P05", "2026-09-10")
  ).resolves.toBeUndefined();

  if (original) process.env.RESEND_API_KEY = original;
});

test("sendReservationConfirmation does not throw on network failure", async () => {
  const original = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test-key";
  const originalFetch = global.fetch;
  // @ts-expect-error - intentional test override
  global.fetch = () => {
    throw new Error("network down");
  };
  // Der Fehler ist erwartet. Seine Meldung gehoert nicht in die Ausgabe des Testlaufs.
  const log = spyOn(console, "error").mockImplementation(() => {});

  await expect(
    sendReservationConfirmation("user@example.org", "Max", "P05", "2026-09-10")
  ).resolves.toBeUndefined();

  log.mockRestore();
  global.fetch = originalFetch;
  if (original) process.env.RESEND_API_KEY = original;
  else delete process.env.RESEND_API_KEY;
});

test("buildWelcomeEmail returns correct payload with the password in the text", () => {
  const email = buildWelcomeEmail("newuser@example.org", "Neu Angelegt", "Ab12cd34Ef56gh78");
  expect(email.to).toBe("newuser@example.org");
  expect(email.html).toContain("Neu Angelegt");
  expect(email.html).toContain("newuser@example.org");
  expect(email.html).toContain("Ab12cd34Ef56gh78");
});

test("sendWelcomeEmail returns false (not throw) when API key is missing", async () => {
  const original = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;

  const sent = await sendWelcomeEmail("newuser@example.org", "Neu Angelegt", "pw");
  expect(sent).toBe(false);

  if (original) process.env.RESEND_API_KEY = original;
});

test("sendWelcomeEmail returns false (not throw) on network failure", async () => {
  const original = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test-key";
  const originalFetch = global.fetch;
  // @ts-expect-error - intentional test override
  global.fetch = () => {
    throw new Error("network down");
  };
  // Der Fehler ist erwartet. Seine Meldung gehoert nicht in die Ausgabe des Testlaufs.
  const log = spyOn(console, "error").mockImplementation(() => {});

  const sent = await sendWelcomeEmail("newuser@example.org", "Neu Angelegt", "pw");
  expect(sent).toBe(false);

  log.mockRestore();
  global.fetch = originalFetch;
  if (original) process.env.RESEND_API_KEY = original;
  else delete process.env.RESEND_API_KEY;
});

import { test, expect } from "bun:test";
import { canCancel, holderLabel } from "../src/app/reservations/spot-view";

const freeSpot = { status: "free" as const };
const ownSpot = { status: "occupied" as const, holderName: "Max Mustermann", isOwnReservation: true };
const foreignSpot = { status: "occupied" as const, holderName: "Anna Fischer", isOwnReservation: false };

const normalUser = { isAdmin: false };
const adminUser = { isAdmin: true };

test("canCancel: eigene Reservierung ist stornierbar fuer Nicht-Admin", () => {
  expect(canCancel(ownSpot, normalUser)).toBe(true);
});

test("canCancel: fremde Reservierung ist nicht stornierbar fuer Nicht-Admin", () => {
  expect(canCancel(foreignSpot, normalUser)).toBe(false);
});

test("canCancel: fremde Reservierung ist stornierbar fuer Admin", () => {
  expect(canCancel(foreignSpot, adminUser)).toBe(true);
});

test("canCancel: freier Platz ist nie stornierbar", () => {
  expect(canCancel(freeSpot, adminUser)).toBe(false);
});

test("holderLabel: eigene Reservierung zeigt 'Belegt von dir'", () => {
  expect(holderLabel(ownSpot)).toBe("Belegt von dir");
});

test("holderLabel: fremde Reservierung zeigt den Namen", () => {
  expect(holderLabel(foreignSpot)).toBe("Belegt von Anna Fischer");
});

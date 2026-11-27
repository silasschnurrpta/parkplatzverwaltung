import { expect, test } from "@playwright/test";

// Ein erster Test als Muster: anmelden und die Übersicht sehen.
// Weitere Tests entstehen im Workshop, je Regel ein Fall und ein Gegenfall.
// Alle Tests eines Laufs teilen sich eine Datenbank: Was ein Test bucht, findet der nächste vor.
// Gib deshalb jedem Test einen eigenen Tag oder einen eigenen Platz.
test("Nach der Anmeldung zeigt die Übersicht die Stellplätze", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("E-Mail").fill("mitarbeiter@example.org");
  await page.getByLabel("Passwort").fill("test1234");
  await page.getByRole("button", { name: "Anmelden" }).click();

  await expect(page.getByLabel("Datum")).toBeVisible();
  await expect(page.locator("[data-spot]")).toHaveCount(8);
  await expect(page.locator('[data-spot="P03"]')).toContainText("Innenhof");
});

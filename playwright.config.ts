import { defineConfig } from "@playwright/test";

// Die Tests laufen im Browser gegen die Anwendung. Playwright startet sie selbst, auf einem eigenen
// Port und mit einer eigenen, leeren Datenbank im Arbeitsspeicher. So verändern die Tests deine Daten
// nicht, und jeder Lauf beginnt im selben Zustand. Ist der Port belegt: E2E_PORT auf einen anderen setzen.
const port = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "bun backend/src/server.ts",
    url: `http://localhost:${port}/api/calendar.ics`,
    env: { PORT: String(port), DB_PATH: ":memory:" },
    reuseExistingServer: false,
  },
});

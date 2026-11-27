// Die Tests laufen gegen eine eigene Datenbank in einem temporaeren Ordner.
// So veraendern sie die Daten der laufenden Anwendung nicht, und jeder Lauf beginnt gleich.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DB_PATH = join(mkdtempSync(join(tmpdir(), "stellplatz-test-")), "test.sqlite");
const { seed } = await import("../seed");
await seed();

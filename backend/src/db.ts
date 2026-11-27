import { Database } from "bun:sqlite";

const DB_PATH = process.env.DB_PATH ?? `${import.meta.dir}/../data.sqlite`;

export const db = new Database(DB_PATH, { create: true });

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0
  )
`);

// Soft-Delete: additive Migration, damit bestehende
// data.sqlite-Dateien ohne diese Spalte beim naechsten Start automatisch
// nachgezogen werden. "Loeschen" setzt dieses Feld statt die Zeile zu
// entfernen - reservations.user_id hat eine harte FK ohne ON DELETE, ein
// echtes DELETE wuerde an jeder (auch laengst vergangenen) referenzierenden
// Zeile scheitern.
const usersColumns = db.query("PRAGMA table_info(users)").all() as { name: string }[];
if (!usersColumns.some((c) => c.name === "deleted_at")) {
  db.run("ALTER TABLE users ADD COLUMN deleted_at TEXT");
}

db.run(`
  CREATE TABLE IF NOT EXISTS spots (
    id TEXT PRIMARY KEY,
    location TEXT NOT NULL,
    note TEXT
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id TEXT NOT NULL REFERENCES spots(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Storno-Nachverfolgung. Bewusst ohne FK auf
// reservation_id/user_id/cancelled_by: die reservations-Zeile ist zu diesem
// Zeitpunkt bereits geloescht, und der Nutzer koennte spaeter geloescht
// werden - die Historie soll trotzdem erhalten bleiben.
db.run(`
  CREATE TABLE IF NOT EXISTS reservation_cancellations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reservation_id INTEGER NOT NULL,
    spot_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    cancelled_by INTEGER NOT NULL,
    date TEXT NOT NULL,
    cancelled_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

export type SpotRow = { id: string; location: string; note: string | null };
export type UserRow = {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  is_admin: number;
  deleted_at: string | null;
};
export type ReservationRow = {
  id: number;
  spot_id: string;
  user_id: number;
  date: string;
  created_at: string;
};

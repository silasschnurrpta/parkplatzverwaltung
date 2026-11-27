import { db } from "./src/db";

const spots: { id: string; location: string; note: string | null }[] = [
  { id: "P03", location: "Innenhof", note: null },
  { id: "P04", location: "Innenhof", note: null },
  { id: "P05", location: "Innenhof", note: "Wallbox" },
  { id: "P06", location: "Innenhof", note: "Wallbox" },
  { id: "S01", location: "Seckenheimer Straße", note: null },
  { id: "S02", location: "Seckenheimer Straße", note: null },
  { id: "S03", location: "Seckenheimer Straße", note: null },
  { id: "S04", location: "Seckenheimer Straße", note: "nur Kleinwagen" },
];

// Demo-Konten. Die Adressen sind erfunden; example.org nimmt keine Mail an.
const users: { email: string; name: string; password: string; isAdmin: number }[] = [
  { email: "admin@example.org", name: "Admin", password: "admin123", isAdmin: 1 },
  { email: "mitarbeiter@example.org", name: "Anna Fischer", password: "test1234", isAdmin: 0 },
  { email: "mitarbeiter2@example.org", name: "Tom Weber", password: "test1234", isAdmin: 0 },
  { email: "mitarbeiter3@example.org", name: "Julia Becker", password: "test1234", isAdmin: 0 },
];

/** Legt Plaetze und Demo-Konten an, soweit sie fehlen. Mehrfach ausfuehrbar. */
export async function seed(): Promise<void> {
  const insertSpot = db.query(
    "INSERT OR IGNORE INTO spots (id, location, note) VALUES ($id, $location, $note)"
  );
  for (const s of spots) {
    insertSpot.run({ $id: s.id, $location: s.location, $note: s.note });
  }

  const findUser = db.query("SELECT id FROM users WHERE email = $email");
  const insertUser = db.query(
    "INSERT INTO users (email, password_hash, name, is_admin) VALUES ($email, $hash, $name, $isAdmin)"
  );
  for (const u of users) {
    if (!findUser.get({ $email: u.email })) {
      const hash = await Bun.password.hash(u.password);
      insertUser.run({ $email: u.email, $hash: hash, $name: u.name, $isAdmin: u.isAdmin });
    }
  }
}

if (import.meta.main) {
  await seed();
  console.log(`Seed fertig: ${spots.length} Plaetze, ${users.length} Demo-Konten.`);
}

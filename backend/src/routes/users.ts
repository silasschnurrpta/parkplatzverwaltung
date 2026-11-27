import { db } from "../db";
import { generatePassword } from "../auth";
import { sendWelcomeEmail } from "../mailer";

export type PublicUser = { id: number; email: string; name: string; isAdmin: boolean };

export function listUsers(): PublicUser[] {
  const rows = db
    .query(
      "SELECT id, email, name, is_admin as isAdmin FROM users WHERE deleted_at IS NULL ORDER BY name"
    )
    .all() as { id: number; email: string; name: string; isAdmin: number }[];
  return rows.map((r) => ({ id: r.id, email: r.email, name: r.name, isAdmin: !!r.isAdmin }));
}

export type CreateUserResult =
  | { ok: true; user: PublicUser; generatedPassword: string; mailSent: boolean }
  | { ok: false; status: 409; error: string };

export async function createUser(
  email: string,
  name: string,
  isAdmin: boolean
): Promise<CreateUserResult> {
  const generatedPassword = generatePassword();
  const hash = await Bun.password.hash(generatedPassword);

  // Kein SELECT-dann-INSERT-Vorcheck (anfaellig bei parallelen Anfragen mit
  // derselben E-Mail): Der UNIQUE-Constraint auf users.email entscheidet.
  let id: number;
  try {
    const result = db
      .query(
        "INSERT INTO users (email, password_hash, name, is_admin) VALUES ($email, $hash, $name, $isAdmin)"
      )
      .run({ $email: email, $hash: hash, $name: name, $isAdmin: isAdmin ? 1 : 0 });
    id = Number(result.lastInsertRowid);
  } catch {
    return { ok: false, status: 409, error: "email already in use" };
  }
  // Der Admin muss den Zustellstatus sofort in der Antwort sehen, kein
  // fire-and-forget wie bei der Reservierungsbestaetigung.
  const mailSent = await sendWelcomeEmail(email, name, generatedPassword);

  return {
    ok: true,
    user: { id, email, name, isAdmin },
    generatedPassword,
    mailSent,
  };
}

export type DeleteUserResult =
  | { ok: true }
  | { ok: false; status: 404 | 403; error: string }
  | {
      ok: false;
      status: 409;
      error: string;
      blockingReservations: { spotId: string; date: string }[];
    };

/**
 * Prüfreihenfolge: existiert -> Selbstlöschung -> letzter Admin
 * -> aktive/zukünftige Reservierungen -> Soft-Delete (kein echtes DELETE:
 * reservations.user_id hat eine harte FK ohne ON DELETE).
 */
export function deleteUser(id: number, requesterId: number): DeleteUserResult {
  const target = db
    .query("SELECT id, is_admin FROM users WHERE id = $id AND deleted_at IS NULL")
    .get({ $id: id }) as { id: number; is_admin: number } | null;
  if (!target) {
    return { ok: false, status: 404, error: "user not found" };
  }

  if (target.id === requesterId) {
    return { ok: false, status: 403, error: "cannot delete your own account" };
  }

  if (target.is_admin) {
    const adminCount = db
      .query("SELECT COUNT(*) as c FROM users WHERE is_admin = 1 AND deleted_at IS NULL")
      .get() as { c: number };
    if (adminCount.c <= 1) {
      return { ok: false, status: 403, error: "cannot delete the last remaining admin" };
    }
  }

  const blockingReservations = db
    .query(
      "SELECT spot_id as spotId, date FROM reservations WHERE user_id = $id AND date >= date('now') ORDER BY date"
    )
    .all({ $id: id }) as { spotId: string; date: string }[];
  if (blockingReservations.length > 0) {
    return {
      ok: false,
      status: 409,
      error: "user has active or upcoming reservations",
      blockingReservations,
    };
  }

  db.query("UPDATE users SET deleted_at = datetime('now') WHERE id = $id").run({ $id: id });
  return { ok: true };
}

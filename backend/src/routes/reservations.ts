import { db } from "../db";

export type CreateResult =
  | { ok: true; reservation: { id: number; spotId: string; date: string } }
  | { ok: false; status: 404 | 409; error: string };

export function createReservation(userId: number, spotId: string, date: string): CreateResult {
  const spot = db.query("SELECT id FROM spots WHERE id = $id").get({ $id: spotId });
  if (!spot) return { ok: false, status: 404, error: "spot not found" };

  // Ein Platz wird je Tag nur einmal vergeben.
  const taken = db
    .query("SELECT id FROM reservations WHERE spot_id = $spot AND user_id = $user AND date = $date")
    .get({ $spot: spotId, $user: userId, $date: date });
  if (taken) return { ok: false, status: 409, error: "spot already reserved for this date" };

  const result = db
    .query("INSERT INTO reservations (spot_id, user_id, date) VALUES ($spot, $user, $date)")
    .run({ $spot: spotId, $user: userId, $date: date });
  return {
    ok: true,
    reservation: { id: Number(result.lastInsertRowid), spotId, date },
  };
}

function todayIso(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export type CancelResult = { ok: true } | { ok: false; status: 403 | 404 | 409; error: string };

const insertCancellation = db.query(
  `INSERT INTO reservation_cancellations (reservation_id, spot_id, user_id, cancelled_by, date)
   VALUES ($reservationId, $spotId, $userId, $cancelledBy, $date)`
);
const deleteReservation = db.query("DELETE FROM reservations WHERE id = $id");

export function cancelReservation(
  reservationId: number,
  requester: { id: number; isAdmin: boolean }
): CancelResult {
  const row = db
    .query("SELECT id, user_id, spot_id, date FROM reservations WHERE id = $id")
    .get({ $id: reservationId }) as
    | { id: number; user_id: number; spot_id: string; date: string }
    | null;

  if (!row) return { ok: false, status: 404, error: "reservation not found" };
  if (row.user_id !== requester.id && !requester.isAdmin) {
    return { ok: false, status: 403, error: "not your reservation" };
  }

  // Vergangene Tage bleiben stehen: Sie gehen in die Auswertung am Jahresende ein.
  if (row.date <= todayIso()) {
    return { ok: false, status: 409, error: "reservation can no longer be cancelled" };
  }

  // Audit-Eintrag + Loeschung atomar: entweder beide
  // Statements gehen durch, oder keins - Historie und Ist-Zustand koennen
  // nie auseinanderlaufen.
  const cancel = db.transaction(() => {
    insertCancellation.run({
      $reservationId: row.id,
      $spotId: row.spot_id,
      $userId: row.user_id,
      $cancelledBy: requester.id,
      $date: row.date,
    });
    deleteReservation.run({ $id: reservationId });
  });
  cancel();

  return { ok: true };
}

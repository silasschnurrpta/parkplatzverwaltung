import { db } from "../db";

export type SpotView = {
  id: string;
  location: string;
  note: string | null;
  status: "free" | "occupied";
  reservationId?: number;
  holderName?: string;
  isOwnReservation?: boolean;
};

export function listSpots(date: string, currentUserId: number): SpotView[] {
  const spots = db.query("SELECT id, location, note FROM spots ORDER BY id").all() as {
    id: string;
    location: string;
    note: string | null;
  }[];

  const reservations = db
    .query(
      `SELECT r.id as reservationId, r.spot_id as spotId, r.user_id as userId
       FROM reservations r
       WHERE r.date = $date`
    )
    .all({ $date: date }) as {
    reservationId: number;
    spotId: string;
    userId: number;
  }[];

  const users = db.query("SELECT id, name FROM users").all() as { id: number; name: string }[];
  const names = new Map(users.map((u) => [u.id, u.name]));
  const bySpot = new Map(reservations.map((r) => [r.spotId, r]));

  return spots.map((s) => {
    const res = bySpot.get(s.id);
    if (res) {
      return {
        ...s,
        status: "occupied" as const,
        reservationId: res.reservationId,
        holderName: names.get(currentUserId),
        isOwnReservation: res.userId === currentUserId,
      };
    }
    return { ...s, status: "free" as const };
  });
}

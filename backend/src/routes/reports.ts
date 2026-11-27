import { db } from "../db";

export type OccupancyBySpot = { spotId: string; location: string; occupiedDays: number };
export type ReservationHistoryEntry = {
  reservationId: number;
  spotId: string;
  location: string;
  userId: number;
  userName: string;
  date: string;
};
export type OccupancyByLocation = { location: string; occupiedDays: number };

export type ReportResult = {
  range: { from: string; to: string };
  occupancyBySpot: OccupancyBySpot[];
  reservationHistory: ReservationHistoryEntry[];
  cancellations: { count: number };
  occupancyByLocation: OccupancyByLocation[];
};

export function getOccupancyBySpot(from: string, to: string): OccupancyBySpot[] {
  return db
    .query(
      `SELECT s.id as spotId, s.location as location, COUNT(r.id) as occupiedDays
       FROM spots s
       LEFT JOIN reservations r ON r.spot_id = s.id AND r.date BETWEEN $from AND $to
       GROUP BY s.id, s.location
       ORDER BY s.id`
    )
    .all({ $from: from, $to: to }) as OccupancyBySpot[];
}

export function getReservationHistory(from: string, to: string): ReservationHistoryEntry[] {
  return db
    .query(
      `SELECT r.id as reservationId, r.spot_id as spotId, s.location as location,
              r.user_id as userId, u.name as userName, r.date as date
       FROM reservations r
       JOIN spots s ON s.id = r.spot_id
       JOIN users u ON u.id = r.user_id
       WHERE r.date BETWEEN $from AND $to
       ORDER BY r.date, r.spot_id`
    )
    .all({ $from: from, $to: to }) as ReservationHistoryEntry[];
}

export function getCancellationCount(from: string, to: string): number {
  const row = db
    .query(
      `SELECT COUNT(*) as count FROM reservation_cancellations
       WHERE date(cancelled_at) BETWEEN $from AND $to`
    )
    .get({ $from: from, $to: to }) as { count: number };
  return row.count;
}

export function getOccupancyByLocation(from: string, to: string): OccupancyByLocation[] {
  return db
    .query(
      `SELECT s.location as location, COUNT(r.id) as occupiedDays
       FROM spots s
       LEFT JOIN reservations r ON r.spot_id = s.id AND r.date BETWEEN $from AND $to
       GROUP BY s.location
       ORDER BY s.location`
    )
    .all({ $from: from, $to: to }) as OccupancyByLocation[];
}

export function buildReport(from: string, to: string): ReportResult {
  return {
    range: { from, to },
    occupancyBySpot: getOccupancyBySpot(from, to),
    reservationHistory: getReservationHistory(from, to),
    cancellations: { count: getCancellationCount(from, to) },
    occupancyByLocation: getOccupancyByLocation(from, to),
  };
}

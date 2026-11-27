import { db } from "../db";

function formatDateForIcs(date: string): string {
  return date.replace(/-/g, "");
}

function nextDay(date: string): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function buildCalendarFeed(): string {
  const rows = db
    .query(
      `SELECT r.id as id, r.spot_id as spotId, r.date as date, u.name as holderName, s.location as location
       FROM reservations r
       JOIN users u ON u.id = r.user_id
       JOIN spots s ON s.id = r.spot_id
       ORDER BY r.date, r.spot_id`
    )
    .all() as { id: number; spotId: string; date: string; holderName: string; location: string }[];

  const now = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const events = rows.map((r) => {
    const start = formatDateForIcs(r.date);
    const end = formatDateForIcs(nextDay(r.date));
    return [
      "BEGIN:VEVENT",
      `UID:reservation-${r.id}@stellplatzverwaltung-mannheim`,
      `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEscape(`${r.spotId} belegt von ${r.holderName}`)}`,
      `LOCATION:${icsEscape(r.location)}`,
      "END:VEVENT",
    ].join("\r\n");
  });

  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Stellplatzverwaltung Mannheim//DE",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      ...events,
      "END:VCALENDAR",
    ].join("\r\n") + "\r\n"
  );
}

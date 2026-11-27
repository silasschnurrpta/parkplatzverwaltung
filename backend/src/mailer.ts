const RESEND_API_URL = "https://api.resend.com/emails";
const FROM_ADDRESS = process.env.MAIL_FROM ?? "Stellplatzverwaltung Mannheim <onboarding@resend.dev>";

export type EmailPayload = {
  from: string;
  to: string;
  subject: string;
  html: string;
};

export function buildConfirmationEmail(
  toEmail: string,
  name: string,
  spotId: string,
  date: string
): EmailPayload {
  return {
    from: FROM_ADDRESS,
    to: toEmail,
    subject: `Reservierung bestaetigt: Platz ${spotId} am ${date}`,
    html: `<p>Hallo ${name},</p><p>dein Stellplatz <strong>${spotId}</strong> ist fuer den <strong>${date}</strong> reserviert.</p><p>Du kannst die Reservierung jederzeit in der Stellplatzverwaltung wieder stornieren.</p>`,
  };
}

export function buildWelcomeEmail(toEmail: string, name: string, password: string): EmailPayload {
  return {
    from: FROM_ADDRESS,
    to: toEmail,
    subject: "Zugang zur Stellplatzverwaltung Mannheim",
    html: `<p>Hallo ${name},</p><p>fuer dich wurde ein Zugang zur Stellplatzverwaltung Mannheim angelegt.</p><p>Login: <strong>${toEmail}</strong><br>Passwort: <strong>${password}</strong></p><p>Du kannst dich damit sofort anmelden.</p>`,
  };
}

/**
 * Im Gegensatz zu sendReservationConfirmation() awaited und mit Rueckgabewert:
 * Der Admin muss den Zustellstatus synchron in der Anlege-Antwort sehen, nicht
 * nur im Server-Log.
 */
export async function sendWelcomeEmail(
  toEmail: string,
  name: string,
  password: string
): Promise<boolean> {
  const payload = buildWelcomeEmail(toEmail, name, password);
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error("RESEND_API_KEY fehlt - Willkommens-Mail wird nicht versendet.");
    return false;
  }

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`Resend-Versand (Willkommens-Mail) fehlgeschlagen: ${res.status} ${await res.text()}`);
    }
    return res.ok;
  } catch (err) {
    console.error("Resend-Versand (Willkommens-Mail) fehlgeschlagen:", err);
    return false;
  }
}

export async function sendReservationConfirmation(
  toEmail: string,
  name: string,
  spotId: string,
  date: string
): Promise<void> {
  const payload = buildConfirmationEmail(toEmail, name, spotId, date);
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error("RESEND_API_KEY fehlt - E-Mail wird nicht versendet.");
    return;
  }

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`Resend-Versand fehlgeschlagen: ${res.status} ${await res.text()}`);
    }
  } catch (err) {
    console.error("Resend-Versand fehlgeschlagen:", err);
  }
}

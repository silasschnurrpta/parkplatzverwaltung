import { db } from "./db";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64url(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? encoder.encode(input) : input;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64urlDecode(input: string): Uint8Array {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Ohne 0/O/1/l/I - beim Abtippen eines per Mail zugestellten Passworts leicht
// zu verwechselnde Zeichen.
const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Generiert ein zufaelliges Initial-Passwort. */
export function generatePassword(length = 16): string {
  const alphabetSize = PASSWORD_ALPHABET.length;
  // Rejection-Sampling gegen Modulo-Bias: Bytes >= maxValid werden verworfen,
  // statt per "% alphabetSize" ungleichmaessig auf das Alphabet abzubilden.
  const maxValid = 256 - (256 % alphabetSize);
  const byte = new Uint8Array(1);
  let result = "";
  while (result.length < length) {
    crypto.getRandomValues(byte);
    if (byte[0] < maxValid) {
      result += PASSWORD_ALPHABET[byte[0] % alphabetSize];
    }
  }
  return result;
}

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";
const EXPIRY_SECONDS = 12 * 60 * 60;

async function getKey() {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export type JwtPayload = {
  sub: number;
  email: string;
  name: string;
  isAdmin: boolean;
  exp: number;
};

export async function signToken(payload: Omit<JwtPayload, "exp">): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const exp = Math.floor(Date.now() / 1000) + EXPIRY_SECONDS;
  const fullPayload: JwtPayload = { ...payload, exp };
  const headerB64 = base64url(JSON.stringify(header));
  const payloadB64 = base64url(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const key = await getKey();
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  const sigB64 = base64url(new Uint8Array(sig));
  return `${data}.${sigB64}`;
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const key = await getKey();

  let sigBytes: Uint8Array;
  try {
    sigBytes = base64urlDecode(sigB64);
  } catch {
    return null;
  }

  const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(data));
  if (!valid) return null;

  try {
    const payload = JSON.parse(decoder.decode(base64urlDecode(payloadB64))) as JwtPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function login(
  email: string,
  password: string
): Promise<{ token: string; user: { id: number; name: string; email: string; isAdmin: boolean } } | null> {
  const row = db
    .query("SELECT * FROM users WHERE email = $email AND deleted_at IS NULL")
    .get({ $email: email }) as
    | { id: number; email: string; password_hash: string; name: string; is_admin: number }
    | null;
  if (!row) return null;

  const ok = await Bun.password.verify(password, row.password_hash);
  if (!ok) return null;

  const token = await signToken({
    sub: row.id,
    email: row.email,
    name: row.name,
    isAdmin: !!row.is_admin,
  });

  return {
    token,
    user: { id: row.id, name: row.name, email: row.email, isAdmin: !!row.is_admin },
  };
}

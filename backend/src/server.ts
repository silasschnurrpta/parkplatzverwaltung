import { login, verifyToken, type JwtPayload } from "./auth";
import { sendReservationConfirmation } from "./mailer";
import { listSpots } from "./routes/spots";
import { createReservation, cancelReservation } from "./routes/reservations";
import { buildCalendarFeed } from "./routes/calendar";
import { buildReport } from "./routes/reports";
import { createUser, listUsers, deleteUser } from "./routes/users";
import { seed } from "../seed";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cors(res: Response): Response {
  res.headers.set("Access-Control-Allow-Origin", "*");
  res.headers.set("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return res;
}

function json(data: unknown, status = 200): Response {
  return cors(
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    })
  );
}

function noContent(status = 204): Response {
  return cors(new Response(null, { status }));
}

function preflight(): Response {
  return cors(new Response(null, { status: 204 }));
}

async function auth(req: Request): Promise<JwtPayload | null> {
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return verifyToken(header.slice("Bearer ".length));
}

// Die gebaute Oberflaeche. Der Server liefert sie mit aus, damit ein Befehl zum Starten genuegt.
const UI_DIR = `${import.meta.dir}/../../frontend/dist/frontend/browser`;

async function ui(req: Request): Promise<Response> {
  const path = decodeURIComponent(new URL(req.url).pathname);
  if (path.startsWith("/api/") || path.includes("..")) return json({ error: "not found" }, 404);
  const file = Bun.file(`${UI_DIR}${path}`);
  if (path !== "/" && (await file.exists())) return new Response(file);
  // Alle anderen Pfade gehoeren dem Router der Oberflaeche.
  const index = Bun.file(`${UI_DIR}/index.html`);
  if (await index.exists()) return new Response(index);
  return new Response(
    "Die Oberflaeche ist nicht gebaut. Im Hauptordner: bun run ui:install, dann bun run ui:build.",
    { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
  );
}

export function createServer(port: number | string = 0) {
  return Bun.serve({
    port,
    routes: {
      "/api/auth/login": {
        OPTIONS: () => preflight(),
        POST: async (req) => {
          const body = (await req.json().catch(() => null)) as
            | { email?: string; password?: string }
            | null;
          if (!body?.email || !body?.password) {
            return json({ error: "email and password required" }, 400);
          }
          const result = await login(body.email, body.password);
          if (!result) return json({ error: "invalid credentials" }, 401);
          return json({ token: result.token, user: result.user });
        },
      },
      "/api/spots": {
        OPTIONS: () => preflight(),
        GET: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          const url = new URL(req.url);
          const date = url.searchParams.get("date");
          if (!date) return json({ error: "date query param required" }, 400);
          return json(listSpots(date, user.sub));
        },
      },
      "/api/reservations": {
        OPTIONS: () => preflight(),
        POST: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          const body = (await req.json().catch(() => null)) as
            | { spotId?: string; date?: string }
            | null;
          if (!body?.spotId || !body?.date) {
            return json({ error: "spotId and date required" }, 400);
          }
          const result = createReservation(user.sub, body.spotId, body.date);
          if (!result.ok) return json({ error: result.error }, result.status);

          sendReservationConfirmation(user.email, user.name, body.spotId, body.date).catch(() => {});

          return json(result.reservation, 201);
        },
      },
      "/api/calendar.ics": {
        GET: async () => {
          return cors(
            new Response(buildCalendarFeed(), {
              status: 200,
              headers: { "Content-Type": "text/calendar; charset=utf-8" },
            })
          );
        },
      },
      "/api/reports": {
        OPTIONS: () => preflight(),
        GET: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          if (!user.isAdmin) return json({ error: "forbidden" }, 403);

          const url = new URL(req.url);
          const from = url.searchParams.get("from");
          const to = url.searchParams.get("to");
          if (!from || !to || !DATE_RE.test(from) || !DATE_RE.test(to)) {
            return json({ error: "from and to query params (YYYY-MM-DD) required" }, 400);
          }

          return json(buildReport(from, to));
        },
      },
      "/api/users": {
        OPTIONS: () => preflight(),
        GET: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          if (!user.isAdmin) return json({ error: "forbidden" }, 403);
          return json(listUsers());
        },
        POST: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          if (!user.isAdmin) return json({ error: "forbidden" }, 403);

          const body = (await req.json().catch(() => null)) as
            | { email?: string; name?: string; isAdmin?: boolean }
            | null;
          if (!body?.email || !body?.name) {
            return json({ error: "email and name required" }, 400);
          }

          const result = await createUser(body.email, body.name, !!body.isAdmin);
          if (!result.ok) return json({ error: result.error }, result.status);
          return json(result, 201);
        },
      },
      "/api/users/:id": {
        OPTIONS: () => preflight(),
        DELETE: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          if (!user.isAdmin) return json({ error: "forbidden" }, 403);

          const params = (req as unknown as { params: { id: string } }).params;
          const id = Number(params.id);
          const result = deleteUser(id, user.sub);
          if (!result.ok) return json(result, result.status);
          return noContent(204);
        },
      },
      "/api/reservations/:id": {
        OPTIONS: () => preflight(),
        DELETE: async (req) => {
          const user = await auth(req);
          if (!user) return json({ error: "unauthorized" }, 401);
          const params = (req as unknown as { params: { id: string } }).params;
          const id = Number(params.id);
          const result = cancelReservation(id, { id: user.sub, isAdmin: user.isAdmin });
          if (!result.ok) return json({ error: result.error }, result.status);
          return noContent(204);
        },
      },
    },
    fetch(req) {
      return ui(req);
    },
  });
}

if (import.meta.main) {
  await seed(); // Plaetze und Demo-Konten anlegen, falls sie fehlen
  const server = createServer(Number(process.env.PORT ?? 3000));
  console.log(`Stellplatzverwaltung laeuft: http://localhost:${server.port}`);
}

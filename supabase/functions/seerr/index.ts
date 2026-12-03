// The owner's Seerr, for the site. The Seerr address and API key live here as Supabase secrets (SEERR_URL,
// SEERR_API_KEY) and never reach the browser.
//   GET  ?id=<tmdb id>   -> { status, plexUrl }            any signed-in member: is it on Plex?
//   POST { id }          -> { status, plexUrl, asked }     admins only: ask Seerr for the movie (DEC-011)
//   GET  ?users=1        -> { users: [{ plexId, name, email }] }  admins only: for linking members to Plex (DEC-019)
// status is one of: available | partial | processing | requested | pending_approval | not_requested
import { seerrFrom, movieStatus, requestMovie, plexUsers, SeerrError } from "../_shared/seerr.ts";

const ALLOWED_ORIGINS = [
  "https://hobsonmovieclub.com",
  "https://www.hobsonmovieclub.com",
  "https://jeremyhobson111.github.io",
  "http://localhost:8000",
];

// Supabase has already checked the token's signature (verify_jwt). The public anon key is also
// a valid token, so additionally require a real signed-in person.
function jwtRole(req: Request): string | null {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.role ?? null;
  } catch {
    return null;
  }
}

// Admins only: ask the database as the caller. The admins table shows a person only their own row.
async function isAdmin(req: Request): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return false;
  try {
    const res = await fetch(`${url}/rest/v1/admins?select=user_id`, { headers: { apikey: anon, Authorization: req.headers.get("authorization") ?? "" } });
    const rows = res.ok ? await res.json() : [];
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

const goodId = (v: unknown) => /^\d{1,9}$/.test(String(v ?? "")) ? Number(v) : null;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    // Short cache for checks: availability changes when a download finishes. Requests are never cached.
    "Cache-Control": req.method === "GET" ? "private, max-age=60" : "no-store",
  };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "GET" && req.method !== "POST") return reply({ error: "Use GET or POST." }, 405);
  if (jwtRole(req) !== "authenticated") return reply({ error: "Please sign in." }, 401);

  const seerr = seerrFrom((k) => Deno.env.get(k), fetch);
  if (!seerr) return reply({ error: "Seerr has not been set up yet." }, 500);

  try {
    if (req.method === "GET" && new URL(req.url).searchParams.has("users")) {
      if (!(await isAdmin(req))) return reply({ error: "Admins only." }, 403);
      headers["Cache-Control"] = "no-store"; // emails: never keep a copy
      return reply({ users: await plexUsers(seerr) });
    }
    if (req.method === "GET") {
      const id = goodId(new URL(req.url).searchParams.get("id"));
      if (id === null) return reply({ error: "Bad movie id." }, 400);
      return reply(await movieStatus(seerr, id));
    }
    if (!(await isAdmin(req))) return reply({ error: "Admins only." }, 403);
    const input = await req.json().catch(() => null);
    const id = goodId(input?.id);
    if (id === null) return reply({ error: "Bad movie id." }, 400);
    return reply(await requestMovie(seerr, id));
  } catch (e) {
    if (e instanceof SeerrError) return reply({ error: e.message }, e.code);
    return reply({ error: "Something went wrong." }, 500);
  }
});

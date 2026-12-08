// Checks the Seerr status function without deploying it. Run from the repo root:
//   node --experimental-strip-types --no-warnings tests/seerr.check.mjs
// (Node runs the real supabase/functions/seerr/index.ts with a stand-in for Deno and a fake Seerr.)
import assert from "node:assert/strict";

const env = { SEERR_URL: "https://seerr.example.com/", SEERR_API_KEY: "api-key", SUPABASE_URL: "https://db.example.com", SUPABASE_ANON_KEY: "anon" };
let handler;
globalThis.Deno = { serve: (fn) => { handler = fn; }, env: { get: (k) => env[k] } };

const calls = [];
let fake = { status: 200, body: {} };
globalThis.fetch = async (url, opts) => {
  calls.push({ url, opts });
  if (fake.throws) throw new Error("offline");
  if (fake.route) { const [status, body] = fake.route(String(url), opts ?? {}); return new Response(JSON.stringify(body), { status }); }
  return new Response(JSON.stringify(fake.body), { status: fake.status });
};

await import(new URL("../supabase/functions/seerr/index.ts", import.meta.url).href);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (role) => `h.${b64({ role })}.s`;
const get = (qs, role = "authenticated") => handler(new Request(`https://x/functions/v1/seerr${qs}`, { headers: { authorization: `Bearer ${jwt(role)}` } }));
const results = [];
const check = (name, ok) => results.push(`${ok ? "PASS" : "FAIL"}  ${name}`);

let r = await get("?id=14160", "anon");
check("the public anon key is refused (401), Seerr never called", r.status === 401 && calls.length === 0);

r = await get("?id=abc");
check("a bad movie id is a 400, Seerr never called", r.status === 400 && calls.length === 0);

fake = { status: 200, body: { mediaInfo: { status: 5, plexUrl: "https://app.plex.tv/desktop#!/server/x/details?key=1" } } };
r = await get("?id=14160");
let body = await r.json();
check("available movie returns status and Plex link", r.status === 200 && body.status === "available" && body.plexUrl.startsWith("https://app.plex.tv/"));
check("it calls Seerr with the API key and no double slash", calls[0].url === "https://seerr.example.com/api/v1/movie/14160" && calls[0].opts.headers["X-Api-Key"] === "api-key");
check("a check only reads (no POST)", !calls[0].opts.method || calls[0].opts.method === "GET");

fake = { status: 200, body: { mediaInfo: { status: 5, mediaUrl: "https://app.plex.tv/desktop#!/server/x/details?key=2" } } };
body = await (await get("?id=14160")).json();
check("Seerr's mediaUrl is passed on as the Plex link", body.plexUrl?.endsWith("key=2"));

for (const [n, name] of [[2, "requested"], [3, "processing"], [4, "partial"]]) {
  fake = { status: 200, body: { mediaInfo: { status: n } } };
  body = await (await get("?id=1")).json();
  check(`Seerr status ${n} becomes "${name}"`, body.status === name && body.plexUrl === null);
}

fake = { status: 200, body: {} };
body = await (await get("?id=1")).json();
check("no mediaInfo means not_requested", body.status === "not_requested");

fake = { status: 200, body: { mediaInfo: { status: 5, plexUrl: "javascript:alert(1)" } } };
body = await (await get("?id=1")).json();
check("a non-http Plex link is dropped", body.plexUrl === null);

fake = { status: 404, body: {} };
check("Seerr 404 is passed on as 404", (await get("?id=1")).status === 404);

fake = { status: 500, body: {} };
check("Seerr failing is a 502", (await get("?id=1")).status === 502);

fake = { throws: true };
check("Seerr unreachable is a clean 502, not a crash", (await get("?id=1")).status === 502);

// ---------- asking Seerr for a movie (POST, admins only) ----------
const post = (body, role = "authenticated") => handler(new Request("https://x/functions/v1/seerr", { method: "POST", headers: { authorization: `Bearer ${jwt(role)}` }, body: JSON.stringify(body) }));
// A pretend database and Seerr: `admin` decides the admins answer, `media` the movie's state, `answer` the request reply.
const world = (o) => ({ route: (url, opts) => {
  if (url.startsWith("https://db.example.com/rest/v1/admins")) return [200, o.admin ? [{ user_id: "me" }] : []];
  if (url.endsWith("/api/v1/request")) return o.answer ?? [201, { status: 2 }];
  return [200, o.media ? { mediaInfo: o.media } : {}];
} });
const requests = () => calls.filter((c) => c.url.endsWith("/api/v1/request"));

calls.length = 0;
fake = world({ admin: false });
r = await post({ id: 14160 });
check("a member who isn't an admin can't request (403), Seerr never asked", r.status === 403 && requests().length === 0);

fake = world({ admin: true });
check("anon key can't request", (await post({ id: 1 }, "anon")).status === 401);
check("a bad id is a 400", (await post({ id: "1; drop" })).status === 400 && requests().length === 0);

calls.length = 0;
r = await post({ id: 14160 });
body = await r.json();
const sent = requests()[0];
check("a new movie is requested and reported as asked", r.status === 200 && body.asked === true && body.status === "requested");
check("the request is a regular (not 4K) movie by TMDB id, with the API key", sent && sent.opts.method === "POST" && JSON.parse(sent.opts.body).mediaId === 14160 && JSON.parse(sent.opts.body).mediaType === "movie" && JSON.parse(sent.opts.body).is4k === false && sent.opts.headers["X-Api-Key"] === "api-key");

for (const [n, name] of [[5, "available"], [3, "processing"], [2, "requested"]]) {
  calls.length = 0;
  fake = world({ admin: true, media: { status: n } });
  body = await (await post({ id: 1 })).json();
  check(`already ${name}: nothing new is requested`, body.asked === false && body.status === name && requests().length === 0);
}

fake = world({ admin: true, answer: [201, { status: 1 }] });
body = await (await post({ id: 1 })).json();
check("a request waiting for approval says so", body.status === "pending_approval" && body.asked === true);

fake = world({ admin: true, answer: [409, {}] });
body = await (await post({ id: 1 })).json();
check("asked at the same moment by someone else (409) counts as requested", body.status === "requested" && body.asked === false);

fake = world({ admin: true, answer: [201, { status: 3 }] });
check("a declined request is an error", (await post({ id: 1 })).status === 502);

fake = world({ admin: true, answer: [500, {}] });
check("Seerr failing to request is a 502", (await post({ id: 1 })).status === 502);

// ---------- Seerr's Plex users, for matching members (admins only) ----------
const userWorld = (admin) => ({ route: (url) => {
  if (url.startsWith("https://db.example.com/rest/v1/admins")) return [200, admin ? [{ user_id: "me" }] : []];
  return [200, { results: [
    { plexId: 10000001, plexUsername: "samwatches", email: "Sam@Example.com", permissions: 2, avatar: "x" },
    { plexId: null, username: "local-only", email: "no@example.com" },
  ] }];
} });
calls.length = 0;
fake = userWorld(false);
r = await get("?users=1");
check("only admins can list Plex users, Seerr never asked", r.status === 403 && !calls.some((c) => c.url.includes("/api/v1/user")));
fake = userWorld(true);
r = await get("?users=1");
body = await r.json();
check("admins get Plex id, name and lowercased email only, skipping non-Plex users", r.status === 200 && JSON.stringify(body.users) === JSON.stringify([{ plexId: 10000001, name: "samwatches", email: "sam@example.com" }]));
check("the list is never cached", r.headers.get("cache-control") === "no-store");

delete env.SEERR_API_KEY;
check("missing secret is a clear 500", (await get("?id=1")).status === 500);

console.log(results.join("\n"));
assert.ok(!results.some((l) => l.startsWith("FAIL")), "some checks failed");

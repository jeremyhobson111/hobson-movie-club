// Checks the live club server without deploying it. Run from the repo root:
//   node --experimental-strip-types --no-warnings tests/club-server.check.mjs
// It runs the real supabase/functions/club/handler.ts with a pretend database, Seerr, login and push sender.
// Everyone here is made up.
import assert from "node:assert/strict";
import { makeHandler } from "../supabase/functions/club/handler.ts";
import { FILMS } from "../js/club/sample-films.js";
import { moment } from "../js/club/time.js";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const ids = [ADMIN, ...[2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`)];
const STRANGER = "00000000-0000-4000-8000-000000000009";
const env = { SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon", SEERR_URL: "https://seerr.test", SEERR_API_KEY: "k" };

// ---------- the pretend world ----------
let tmdb = 1000;
const filmRows = Object.values(FILMS).map((f) => ({ data: { ...f, tmdbId: tmdb++ } }));
const db = {
  state: null, saves: 0, conflictOnce: false,
  plexEvents: [], plexAccounts: [], avatars: new Map(), survey: [],
  members: ids.map((id, i) => ({ user_id: id, display_name: `Person ${i + 1}`, email: `p${i + 1}@example.com` })),
  admins: [{ user_id: ADMIN }], log: [], subs: ids.map((id, i) => ({ id: i + 1, user_id: id, endpoint: `https://push.test/${i}`, p256dh: "x", auth: "y" })),
};
const seerr = { requested: [], available: new Set() };
const pushed = [];
let now = moment("2026-12-07", "09:00", "America/Los_Angeles");
let n = 7;
const rng = () => ((n = (n * 16807) % 2147483647) / 2147483647);

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
async function fakeFetch(url, opts = {}) {
  const u = new URL(url);
  const method = opts.method ?? "GET";
  if (u.host === "db.test" && u.pathname === "/auth/v1/user") {
    const token = (opts.headers?.Authorization ?? "").replace("Bearer ", "");
    return token.startsWith("good-") ? json({ id: token.slice(5) }) : json({ msg: "bad" }, 401);
  }
  if (u.host === "seerr.test") {
    const id = Number(u.pathname.split("/").pop());
    if (u.pathname === "/api/v1/request") { seerr.requested.push(JSON.parse(opts.body).mediaId); return json({ status: 2 }, 201); }
    if (seerr.available.has(id)) return json({ mediaInfo: { status: 5 } });
    return json(seerr.requested.includes(id) ? { mediaInfo: { status: 2 } } : {});
  }
  if (u.host === "api.themoviedb.org") {
    if (u.pathname === "/3/search/movie") return json({ results: u.searchParams.get("query") === "project hail mary" ? [{ id: 687163, vote_count: 900 }, { id: 5, vote_count: 3 }] : [] });
    if (u.pathname === "/3/movie/687163") return json({ id: 687163, title: "Project Hail Mary", release_date: "2026-03-20", runtime: 140, genres: [{ name: "Science Fiction" }], vote_count: 900, overview: "A teacher wakes up alone in space.", release_dates: { results: [{ iso_3166_1: "US", release_dates: [{ type: 4, release_date: "2026-05-20T00:00:00.000Z", certification: "PG-13" }] }] } });
    return json({}, 404);
  }
  if (u.host === "api.mdblist.com") return json({ ratings: [{ source: "tomatoes", value: 94 }, { source: "popcorn", value: 91 }] });
  assert.equal(opts.headers?.apikey, "service", "the database is only used with the server key");
  const table = u.pathname.replace("/rest/v1/", "");
  const q = u.searchParams;
  if (table === "club_state") {
    if (method === "GET") return json(db.state ? [db.state] : []);
    if (method === "POST") { if (db.state) return json({}, 409); db.state = JSON.parse(opts.body); return new Response(null, { status: 201 }); }
    if (method === "PATCH") {
      const v = Number(q.get("version").replace("eq.", ""));
      if (db.alwaysConflict) return json([]);
      if (db.conflictOnce) { db.conflictOnce = false; db.state = { ...db.state, version: db.state.version + 1 }; return json([]); }
      if (!db.state || db.state.version !== v) return json([]);
      db.state = { ...db.state, ...JSON.parse(opts.body) }; db.saves += 1;
      return json([db.state]);
    }
  }
  if (table === "club_films" && method === "POST") { for (const row of JSON.parse(opts.body)) { const at = filmRows.findIndex((f) => f.data.id === row.data.id); if (at >= 0) filmRows[at] = { data: row.data }; else filmRows.push({ data: row.data }); } return new Response(null, { status: 201 }); }
  if (table === "club_films") { const from = Number(q.get("offset")); return json(filmRows.slice(from, from + Number(q.get("limit")))); }
  if (table === "members") { const want = q.get("user_id").slice(4, -1).split(","); return json(db.members.filter((m) => want.includes(m.user_id))); }
  if (table === "admins") { const one = q.get("user_id"); return json(one ? db.admins.filter((a) => `eq.${a.user_id}` === one) : db.admins); }
  if (table === "notification_log") {
    if (method === "PATCH") return json([]);
    const row = JSON.parse(opts.body);
    if (db.log.some((l) => l.user_id === row.user_id && l.kind === row.kind && l.dedupe_key === row.dedupe_key)) return json({}, 409);
    db.log.push({ ...row, id: db.log.length + 1 });
    return json([db.log.at(-1)], 201);
  }
  if (table === "club_avatars") {
    if (method === "GET") return json([...db.avatars].map(([member_id, image]) => ({ member_id, image })));
    if (method === "DELETE") { db.avatars.delete(q.get("member_id").slice(3)); return new Response(null, { status: 204 }); }
    const row = JSON.parse(opts.body); db.avatars.set(row.member_id, row.image); return new Response(null, { status: 201 });
  }
  if (table === "survey_responses") return json(db.survey);
  if (table === "plex_events") return json(db.plexEvents.filter((e) => `eq.${e.tmdb_id}` === q.get("tmdb_id")));
  if (table === "plex_accounts") return json(db.plexAccounts);
  if (table === "push_subscriptions") return json(db.subs.filter((s) => `eq.${s.user_id}` === q.get("user_id")));
  throw new Error(`unexpected call ${method} ${url}`);
}

const handler = makeHandler({ env: (k) => env[k], fetch: fakeFetch, send: async (sub, payload) => { pushed.push({ sub: sub.endpoint, ...JSON.parse(payload) }); }, now: () => now, rng });
const call = async (body, who) => {
  const res = await handler(new Request("https://x/functions/v1/club", { method: "POST", headers: who ? { authorization: `Bearer good-${who}` } : {}, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const results = [];
const check = (name, ok) => results.push(`${ok ? "PASS" : "FAIL"}  ${name}`);

// ---------- before the club exists ----------
let r = await call({ op: "tick" });
check("the timer works with no login, and does nothing before the club starts", r.status === 200 && db.state === null);
check("looking without a login is refused", (await call({ op: "view" })).status === 401);
r = await handler(new Request("https://x", { method: "POST", headers: { authorization: "Bearer forged" }, body: '{"op":"view"}' }));
check("a forged login is refused", r.status === 401);
r = await call({ op: "view" }, ids[1]);
check("before setup, members are told it hasn't started", r.body.started === false && r.body.admin === false);
check("only an admin can start the club", (await call({ op: "setup", memberIds: ids }, ids[1])).status === 403);
check("starting needs real members", (await call({ op: "setup", memberIds: [STRANGER] }, ADMIN)).status === 400);

// People typed their favorites in the survey (some not in the list); the club matches them when it starts.
db.members[3].display_name = "";
db.survey.push({ user_id: ids[3], display_name: "Nina", answers: {} });
db.survey.push({ user_id: ids[1], answers: { 3: ["heat", "The Princess Bride (1987)", "Zzzz Unknown Film"] } });

// ---------- starting ----------
r = await call({ op: "setup", memberIds: ids }, ADMIN);
const state = () => db.state.data;
const picker = () => state().rounds.at(-1).pickerId;
check("the admin starts the club and gets their view back", r.status === 200 && r.body.view && Object.keys(state().members).length === 5);
check("the admin is an admin in the club, others aren't", state().members[ADMIN].isAdmin && !state().members[ids[1]].isAdmin);
check("the first picker's phone is told it's their turn", pushed.some((p) => p.sub === `https://push.test/${ids.indexOf(picker())}` && /your turn/i.test(p.title)));
check("starting twice is refused", (await call({ op: "setup", memberIds: ids }, ADMIN)).status === 409);
check("someone not in the club sees nothing of it", JSON.stringify((await call({ op: "view" }, STRANGER)).body) === '{"started":true,"member":false}');

check("a member with no set name is called by the name they gave in the survey", state().members[ids[3]].name === "Nina");
check("favorites typed in the survey are matched to movies at setup", state().members[ids[1]].favorites.length === 2
  && state().members[ids[1]].favorites.includes(filmRows.find((r) => r.data.title === "Heat").data.id));
check("only admins can re-run the matching, and it says what it couldn't find", (await call({ op: "matchFavorites" }, ids[2])).status === 403
  && (await call({ op: "matchFavorites" }, ADMIN)).body.matched === 0);
db.survey.push({ user_id: ids[2], answers: { 3: ["Goodfellas", "Not A Film"] } });
r = await call({ op: "matchFavorites" }, ADMIN);
check("matching later fills in newcomers and reports unmatched titles", r.body.matched === 1 && r.body.people === 1 && r.body.unmatched.some((u) => u.title === "Not A Film"));

// ---------- secrets stay secret ----------
const other = ids.find((id) => id !== picker());
const theirs = (await call({ op: "view" }, other)).body.view;
const mine = (await call({ op: "view" }, picker())).body.view;
check("only the picker gets the draw", mine.rounds.at(-1).draw && theirs.rounds.at(-1).draw === undefined);
check("rating before a movie is picked is a friendly error", (await call({ op: "act", name: "rate", args: { roundId: state().rounds[0].id, stars: 4 } }, other)).status === 400);

// ---------- picking requests the movie on Seerr straight away ----------
const p = picker();
for (let pair = 0; pair < 5; pair++) await call({ op: "act", name: "choose", args: { pair, side: 0 } }, p);
await call({ op: "act", name: "revealMovies" }, p);
pushed.length = 0;
r = await call({ op: "act", name: "pick", args: { index: 0 } }, p);
const round = state().rounds[0];
const film = filmRows.find((f) => f.data.id === round.filmId).data;
check("picking asks Seerr for that exact movie at once", seerr.requested.includes(film.tmdbId) && round.plex.status === "requested");
check("everyone's phone hears what was picked, once each", ids.every((id, i) => pushed.filter((x) => x.sub === `https://push.test/${i}` && /^This week/.test(x.title)).length === 1));
check("the push opens the live club", pushed.every((x) => x.url.startsWith("club.html?live#/")));

// ---------- someone finishes watching ----------
db.plexEvents.push({ tmdb_id: film.tmdbId, plex_account_id: 555, plex_account_title: "Someone" });
db.plexAccounts.push({ member_id: other, plex_user_id: 555, plex_name: "someone" });
pushed.length = 0;
await call({ op: "tick" });
await call({ op: "tick" });
check("finishing it on Plex asks that person, and only them, to rate it, once", pushed.length === 1 && /^How was /.test(pushed[0].title) && pushed[0].sub === `https://push.test/${ids.indexOf(other)}`);

// ---------- two people saving at once ----------
db.conflictOnce = true;
const saves = db.saves;
r = await call({ op: "act", name: "rate", args: { roundId: round.id, stars: 3.5, text: "Pretty fun" } }, other);
check("if someone else saved in between, it retries and nothing is lost", r.status === 200 && db.saves === saves + 1 && state().ratings === undefined && state().rounds[0].ratings[other].stars === 3.5);

// A real burst: everyone saves at the same moment, a few taps each. Only one save can win at a time, so the
// rest must keep trying until they get through, and every single change must still be there at the end.
const burstSaves = db.saves;
const burstTexts = ids.flatMap((id) => [1, 2].map((k) => [id, `burst ${k} from ${id}`]));
const burst = await Promise.all(burstTexts.map(([id, text]) => call({ op: "act", name: "sendMessage", args: { text } }, id)));
const kept = Object.values(state().threads).flat().map((m) => m.text);
check("ten taps at the same moment all get through", burst.every((x) => x.status === 200));
check("and each is saved exactly once", db.saves === burstSaves + burstTexts.length && burstTexts.every(([, t]) => kept.filter((k) => k === t).length === 1));

// ---------- the timer moves the week along ----------
const versionBefore = db.state.version;
await call({ op: "tick" });
check("a timer call with nothing due saves nothing", db.state.version === versionBefore);
seerr.available.add(film.tmdbId);
now = round.times.scores + 60e3;
pushed.length = 0;
await call({ op: "tick" });
check("by Sunday night the score is out", Boolean(state().rounds[0].done.scores));
check("Plex is checked again and the movie is marked as there", state().rounds[0].plex.status === "available");
const logged = db.log.length;
await call({ op: "tick" });
check("running the timer twice sends nothing twice", db.log.length === logged);

// ---------- joining later ----------
db.members.push({ user_id: STRANGER, display_name: "", email: "late@example.com" });
r = await call({ op: "addMember", userId: STRANGER }, ADMIN);
check("an admin can add someone, named from their email if they have no name", r.status === 200 && state().members[STRANGER].name === "late");
check("a member can't add people", (await call({ op: "addMember", userId: STRANGER }, ids[1])).status === 403);

// ---------- profile pictures ----------
const pic = "data:image/jpeg;base64,/9j/4AAQ";
check("a member saves their own picture and club members can see it", (await call({ op: "setAvatar", image: pic }, ids[1])).status === 200 && (await call({ op: "avatars" }, ids[2])).body.avatars[ids[1]] === pic);
check("only small JPEGs are accepted", (await call({ op: "setAvatar", image: "https://evil.example/x.jpg" }, ids[1])).status === 400
  && (await call({ op: "setAvatar", image: "data:image/svg+xml;base64,AAAA" }, ids[1])).status === 400
  && (await call({ op: "setAvatar", image: "data:image/jpeg;base64," + "A".repeat(70000) }, ids[1])).status === 400);
db.members.push({ user_id: "00000000-0000-4000-8000-0000000000aa", display_name: "Out", email: "o@example.com" });
check("someone outside the club gets no pictures", (await call({ op: "avatars" }, "00000000-0000-4000-8000-0000000000aa")).status === 403);
await call({ op: "setAvatar", image: null }, ids[1]);
check("removing a picture removes it", !(await call({ op: "avatars" }, ids[2])).body.avatars[ids[1]]);

// ---------- search ----------
// A movie that isn't in the club's list is looked up on TMDB and added (once the secrets exist).
r = await call({ op: "search", q: "project hail mary" }, ids[1]);
check("without TMDB set up, an unknown title just finds nothing", r.body.films.length === 0 && filmRows.length === Object.keys(FILMS).length);
env.TMDB_READ_TOKEN = "t"; env.MDBLIST_API_KEY = "m";
r = await call({ op: "search", q: "project hail mary" }, ids[1]);
check("an unknown title is looked up on TMDB, added to the list and found", r.body.films.length === 1 && r.body.films[0].title === "Project Hail Mary" && r.body.films[0].critic === 94);
check("it is saved to the list once, and a second search doesn't add it again", (await call({ op: "search", q: "project hail mary" }, ids[1])).body.films.length === 1 && filmRows.filter((f) => f.data.title === "Project Hail Mary").length === 1);
// A listed movie that is missing its release dates (so it is hidden) is refreshed when searched for.
const phm = filmRows.find((f) => f.data.title === "Project Hail Mary");
phm.data = { ...phm.data, released: null, home: null, dates: undefined, year: 2026 };
now += 11 * 60e3; // the server keeps the movie list for 10 minutes, so let it reload
r = await call({ op: "search", q: "project hail mary" }, ids[1]);
check("a listed movie without dates is refreshed by a search and then shows", r.body.films.length === 1 && r.body.films[0].dates === 1 && filmRows.filter((f) => f.data.title === "Project Hail Mary").length === 1);
delete env.TMDB_READ_TOKEN; delete env.MDBLIST_API_KEY;
r = await call({ op: "search", q: "back to" }, ids[1]);
check("movie search finds by title", r.body.films.length > 0 && r.body.films.every((f) => /back to/i.test(f.title)));

// ---------- a save that never gets through ----------
db.alwaysConflict = true;
r = await call({ op: "act", name: "saveProfile", args: { name: "Nope", favorites: [], alerts: "all" } }, ids[1]);
db.alwaysConflict = false;
check("if it can never save, it gives up with a clear message instead of hanging", r.status === 500 && /busy/.test(r.body.error) && state().members[ids[1]].name !== "Nope");

// ---------- the admin page's Club tab ----------
check("only admins can see the club's status", (await call({ op: "status" }, ids[1])).status === 403);
r = await call({ op: "status" }, ADMIN);
check("status says it's running, how many movies, and movies per category", r.body.started === true && r.body.films === filmRows.length
  && r.body.categories.length > 20 && r.body.categories.every((c) => typeof c.count === "number" && c.needed > 0) && r.body.members.includes(STRANGER));

check("unknown requests are refused", (await call({ op: "explode" }, ids[1])).status === 400);

// The pretend database allows everything, so check the real permissions are in the migrations: the server
// role gets nothing unless a migration grants it.
const { readdirSync, readFileSync } = await import("node:fs");
const dir = new URL("../supabase/migrations/", import.meta.url);
const grants = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n").match(/^grant [^;]*to service_role;/gim) ?? [];
const readable = (t) => grants.some((g) => /\bselect\b/i.test(g.split(/\bon\b/i)[0]) && g.split(/[\s,;]+/).includes(`public.${t}`));
for (const t of ["admins", "members", "push_subscriptions", "notification_log", "club_state", "club_films", "plex_events", "plex_accounts", "club_avatars", "survey_responses"]) {
  check(`the server may read ${t}`, readable(t));
}

console.log(results.join("\n"));
assert.ok(!results.some((l) => l.startsWith("FAIL")), "some checks failed");

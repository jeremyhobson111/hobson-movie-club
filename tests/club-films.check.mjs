// Checks the movie list job without deploying it. Run from the repo root:
//   node --experimental-strip-types --no-warnings tests/club-films.check.mjs
// It runs the real supabase/functions/club-films code with pretend TMDB, MDBList, Wikidata and database.
import assert from "node:assert/strict";
import { toFilm, seriesTags, fameOf, scoresFrom } from "../supabase/functions/club-films/film.ts";
import { makeHandler, BATCH } from "../supabase/functions/club-films/handler.ts";

const results = [];
const check = (name, ok) => results.push(`${ok ? "PASS" : "FAIL"}  ${name}`);

// ---------- shaping one movie ----------
const details = (over = {}) => ({
  id: 10, title: "Pretend Movie", release_date: "1994-06-10", runtime: 112, vote_count: 9000, overview: "A boxer gets one last shot. Then more happens.",
  poster_path: "/p.jpg", genres: [{ name: "Drama" }, { name: "Crime" }, { name: "Fantasy" }],
  keywords: { keywords: [{ name: "boxing" }, { name: "based on novel or book" }, { name: "based on true story" }] },
  credits: { cast: [{ name: "Tom Hanks" }, { name: "Someone Else" }], crew: [{ job: "Director", name: "Rob Reiner" }, { job: "Writer", name: "Not A Director" }] },
  release_dates: { results: [{ iso_3166_1: "GB", release_dates: [{ certification: "15", type: 3, release_date: "1994-06-01T00:00:00.000Z" }] }, { iso_3166_1: "US", release_dates: [{ certification: "", type: 3, release_date: "1994-06-10T00:00:00.000Z" }, { certification: "R", type: 4, release_date: "1995-01-05T00:00:00.000Z" }, { type: 5, release_date: "1994-12-01T00:00:00.000Z" }] }] },
  ...over,
});
const mdb = { ratings: [{ source: "tomatoes", value: 91 }, { source: "tomatoesaudience", value: null, score: 88 }, { source: "imdb", value: 8.1 }] };
const f = toFilm(details(), mdb, { bestPicture: new Set([10]) });
check("genres map to the club's, with sports from keywords", JSON.stringify(f.genres.sort()) === JSON.stringify(["adventure", "mystery", "sports"]));
check("tags: Best Picture, true story, from a book", ["bestpic", "true", "book"].every((t) => f.tags.includes(t)));
check("people, rating, story, poster and scores come through", f.directors[0] === "Rob Reiner" && f.directors.length === 1 && f.actors[0] === "Tom Hanks"
  && f.certification === "R" && f.story === "A boxer gets one last shot." && f.poster.endsWith("/w342/p.jpg") && f.critic === 91 && f.audience === 88 && f.id === "10");
check("fame from TMDB votes", fameOf(500) === 1 && fameOf(2500) === 2 && fameOf(9000) === 3 && f.fame === 3);
check("no audience score: IMDb stands in", toFilm(details(), { ratings: [{ source: "imdb", value: 7.4 }] }, { bestPicture: new Set() }).audience === 74);
check("no scores at all: not offered", toFilm(details(), { ratings: [] }, { bestPicture: new Set() }) === null);
check("TV movies and shorts are left out", toFilm(details({ genres: [{ name: "TV Movie" }] }), mdb, { bestPicture: new Set() }) === null
  && toFilm(details({ runtime: 40 }), mdb, { bestPicture: new Set() }) === null);
check("not released yet: left out", toFilm(details({ release_date: "" }), mdb, { bestPicture: new Set() }) === null);
const parts = { parts: [{ id: 1, release_date: "1985-07-03" }, { id: 2, release_date: "1989-11-22" }, { id: 3, release_date: "2099-01-01" }] };
check("first of a series is a franchise starter, later ones are sequels", seriesTags(1, parts)[0] === "franchise" && seriesTags(2, parts)[0] === "sequel" && seriesTags(1, { parts: [parts.parts[0]] }).length === 0);
check("MDBList's audience score is found under its other names", scoresFrom({ ratings: [{ source: "popcorn", value: 70 }] }).audience === 70);

check("release and first digital/disc dates are kept (US first), for the watch-at-home rule",
  f.released === Date.parse("1994-06-10") && f.home === Date.parse("1994-12-01") && f.dates === 1);
check("a movie with no digital or disc date has no home date yet", toFilm(details({ release_dates: { results: [] } }), mdb, { bestPicture: new Set() }).home === null);

// ---------- the job ----------
const env = { SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "service", TMDB_READ_TOKEN: "t", MDBLIST_API_KEY: "m" };
let now = Date.parse("2026-12-03T12:00:00Z");
const db = { films: new Map(), skipped: new Map() };
const calls = { mdb: 0, wikidata: 0, discover: 0 };
let mdbLimitAfter = Infinity;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
async function fakeFetch(url, opts = {}) {
  const u = new URL(url);
  if (u.host === "query.wikidata.org") { calls.wikidata++; return json({ results: { bindings: [{ tmdb: { value: "5001" } }] } }); }
  if (u.host === "api.mdblist.com") {
    calls.mdb++;
    if (calls.mdb > mdbLimitAfter) return json({}, 429);
    const id = Number(u.pathname.split("/").pop());
    return json(id % 50 === 0 ? { ratings: [] } : mdb); // every 50th movie has no scores
  }
  if (u.host === "api.themoviedb.org") {
    if (u.pathname === "/3/discover/movie") {
      calls.discover++;
      const page = Number(u.searchParams.get("page"));
      if (u.searchParams.get("with_genres") === "99") return json({ results: page === 1 ? [{ id: 7001 }] : [] });
      const base = u.searchParams.get("sort_by") === "vote_count.desc" ? 0 : 100000;
      return json({ results: page <= 3 ? Array.from({ length: 20 }, (_, i) => ({ id: base + (page - 1) * 20 + i + 1 })) : [] });
    }
    if (u.pathname.startsWith("/3/collection/")) return json(parts);
    const id = Number(u.pathname.split("/").pop());
    return json(details({ id, title: `Movie ${id}` }));
  }
  assert.equal(opts.headers?.apikey, "service");
  const table = u.pathname.replace("/rest/v1/", "");
  const method = opts.method ?? "GET";
  const map = table === "club_films" ? db.films : db.skipped;
  if (method === "GET") {
    const since = u.searchParams.get("updated_at") ?? u.searchParams.get("at");
    let rows = [...map.entries()].map(([id, r]) => ({ id, updated_at: r.updated_at ?? r.at, at: r.at ?? r.updated_at, dates: r.data?.dates ? "1" : null }));
    if (since) rows = rows.filter((r) => r.updated_at >= since.replace("gte.", ""));
    const offset = Number(u.searchParams.get("offset") ?? 0);
    return json(rows.slice(offset, offset + Number(u.searchParams.get("limit") ?? 1000)));
  }
  if (method === "POST") { for (const row of JSON.parse(opts.body)) map.set(row.id, row); return new Response(null, { status: 201 }); }
  if (method === "DELETE") { for (const id of u.searchParams.get("id").slice(4, -1).split(",")) map.delete(id); return new Response(null, { status: 204 }); }
  throw new Error(`unexpected ${method} ${url}`);
}
const handler = makeHandler({ env: (k) => env[k], fetch: fakeFetch, now: () => now });
const run = async () => (await handler(new Request("https://x", { method: "POST", body: "{}" }))).json();

let r = await run();
check(`one run fills in at most ${BATCH} movies`, r.added === BATCH && db.films.size === BATCH && calls.mdb === BATCH);
check("documentaries have their own list and arrive early, then the best-known", db.films.has("7001") && db.films.has("1") && !db.films.has("100001"));
check("Best Picture nominees from Wikidata are marked", calls.wikidata === 1 && [...db.films.values()].every((x) => !x.data.tags.includes("bestpic")));
const before = calls.mdb;
r = await run();
check("a second call within 40 minutes does nothing (protects the MDBList quota)", r.ranRecently === true && calls.mdb === before);

now += 61 * 60e3;
r = await run();
check("the next hour carries on where it left off", db.films.size === 2 * BATCH - db.skipped.size && r.waiting > 0);
check("a movie with no scores is noted as skipped, not saved", db.skipped.has("50") && !db.films.has("50"));

now += 61 * 60e3;
mdbLimitAfter = calls.mdb + 5;
r = await run();
check("when MDBList's daily limit hits, the run stops and keeps what it got", r.added === 5);

mdbLimitAfter = Infinity;
for (let i = 0; i < 10; i++) { now += 61 * 60e3; r = await run(); }
check("eventually everything is filled in, including the Best Picture extra", r.waiting === 0 && db.films.has("5001") && db.films.get("5001").data.tags.includes("bestpic"));
const mdbAtRest = calls.mdb;
now += 61 * 60e3;
r = await run();
check("once full, an hourly run looks nothing up", calls.mdb === mdbAtRest && r.added === 0);
now += 91 * 24 * 3600e3;
r = await run();
check("after 90 days, old movies get refreshed", r.refreshed > 0);

console.log(results.join("\n"));
assert.ok(!results.some((l) => l.startsWith("FAIL")), "some checks failed");

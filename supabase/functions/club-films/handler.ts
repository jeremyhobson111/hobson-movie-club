// Builds and refreshes the club's movie list (`club_films`, DEC-018). A timer calls it every hour. Each run:
//   1. lists candidates: TMDB's best-known well-rated movies, English-language hidden gems, and every Best
//      Picture nominee (from Wikidata, which links nominees to their TMDB ids);
//   2. fills in up to BATCH movies that are missing (or older than REFRESH_DAYS): TMDB details + MDBList scores;
//   3. saves them.
// MDBList's free plan allows about 1,000 lookups a day; BATCH per hour leaves room for the movie cards' own lookups.
// It imports nothing from Deno or npm, so tests/club-films.check.mjs runs it under Node with fake services.
//   POST {} -> { added, refreshed, skipped, total, waiting }
import { toFilm } from "./film.ts";

export const BATCH = 35;
const REFRESH_DAYS = 90;
const TMDB = "https://api.themoviedb.org/3";
// Candidate lists. Each TMDB page has 20 movies, and movies are filled in in this order, so the most-rated
// (best-known) movies arrive first. The first list is the famous ones: TMDB's 1,500 most-rated movies with a
// fair score. Its bar is low on purpose (6.0 of 10) so crowd favorites the critics disliked are there for
// "Critics vs Audience"; the club's own 70% floor still applies to every other category.
const LISTS = [
  // Documentaries get few votes, so neither list below would find them. First, so they arrive early.
  { pages: 5, params: { sort_by: "vote_count.desc", with_genres: "99", "vote_count.gte": "100", "vote_average.gte": "7.0", with_original_language: "en", without_genres: "10770" } },
  { pages: 75, params: { sort_by: "vote_count.desc", "vote_count.gte": "1500", "vote_average.gte": "6.0", without_genres: "10770" } },
  { pages: 20, params: { sort_by: "vote_average.desc", "vote_count.gte": "250", "vote_count.lte": "1999", "vote_average.gte": "7.2", with_original_language: "en", without_genres: "10770,99" } },
];
// Wikidata: films nominated for (or winning) the Academy Award for Best Picture, with their TMDB movie ids.
const BEST_PICTURE_QUERY = `SELECT DISTINCT ?tmdb WHERE {
  { ?film wdt:P1411 wd:Q102427 } UNION { ?film p:P166/ps:P166 wd:Q102427 }
  ?film wdt:P4947 ?tmdb . }`;

export type Deps = { env: (name: string) => string | undefined; fetch: typeof fetch; now: () => number };

export function makeHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
    const url = deps.env("SUPABASE_URL");
    const service = deps.env("SUPABASE_SERVICE_ROLE_KEY");
    const token = deps.env("TMDB_READ_TOKEN");
    const mdbKey = deps.env("MDBLIST_API_KEY");
    if (!url || !service || !token || !mdbKey) return reply({ error: "The server is not set up." }, 500);

    const db = (path: string, init: RequestInit = {}) => deps.fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    const tmdb = async (path: string, params: Record<string, string> = {}) => {
      const res = await deps.fetch(`${TMDB}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}`, accept: "application/json" } });
      if (!res.ok) throw new Error(`TMDB ${res.status}`);
      return res.json();
    };

    try {
      // Anyone can call this address, so a run that comes too soon after the last one does nothing.
      // That keeps the MDBList quota safe however often it's called.
      const since = new Date(deps.now() - 40 * 60e3).toISOString();
      const recent = [
        ...await (await db(`club_films?select=id&updated_at=gte.${encodeURIComponent(since)}&limit=1`)).json(),
        ...await (await db(`club_films_skipped?select=id&at=gte.${encodeURIComponent(since)}&limit=1`)).json(),
      ];
      if (recent.length) return reply({ ranRecently: true });

      // What we already have, and when each was last filled in.
      const have = new Map<string, number>();
      for (let from = 0; ; from += 1000) {
        const rows = await (await db(`club_films?select=id,updated_at,dates:data->>dates&order=id&offset=${from}&limit=1000`)).json();
        // A movie saved before release dates were kept (no `dates` mark) counts as stale, so it gets looked up again (slowly, over a few days).
        for (const r of rows) have.set(r.id, r.dates ? Date.parse(r.updated_at) : 0);
        if (rows.length < 1000) break;
      }
      const filmsHad = new Set(have.keys());
      // Movies looked at and turned down (no scores, a short, a TV movie): left alone until they're stale too.
      for (let from = 0; ; from += 1000) {
        const rows = await (await db(`club_films_skipped?select=id,at&order=id&offset=${from}&limit=1000`)).json();
        for (const r of rows) have.set(r.id, Date.parse(r.at));
        if (rows.length < 1000) break;
      }

      // 1. Candidates, in list order (best known first), without repeats.
      const bestPicture = new Set<number>();
      try {
        const res = await deps.fetch(`https://query.wikidata.org/sparql?${new URLSearchParams({ query: BEST_PICTURE_QUERY, format: "json" })}`, {
          headers: { accept: "application/sparql-results+json", "User-Agent": "HobsonMovieClub/1.0 (family movie club)" },
        });
        const json = await res.json();
        for (const b of json?.results?.bindings ?? []) { const n = Number(b?.tmdb?.value); if (n) bestPicture.add(n); }
      } catch { /* Wikidata down: this run just doesn't mark Best Picture nominees */ }
      const candidates: number[] = [];
      const seen = new Set<number>();
      const add = (id: number) => { if (id && !seen.has(id)) { seen.add(id); candidates.push(id); } };
      for (const list of LISTS) {
        for (let start = 1; start <= list.pages; start += 10) {
          const pages = await Promise.all(Array.from({ length: Math.min(10, list.pages - start + 1) }, (_, i) =>
            tmdb("/discover/movie", { ...list.params, page: String(start + i), include_adult: "false" }).catch(() => null)));
          for (const page of pages) for (const m of page?.results ?? []) add(Number(m.id));
        }
      }
      for (const id of bestPicture) add(id);

      // 2. New movies first, then the stalest ones.
      const stale = deps.now() - REFRESH_DAYS * 24 * 3600e3;
      const missing = candidates.filter((id) => !have.has(String(id)));
      // (have now also holds the skipped ones, so "missing" never includes them)
      const old = candidates.filter((id) => have.has(String(id)) && have.get(String(id))! < stale);
      const todo = [...missing, ...old].slice(0, BATCH);

      const collections = new Map<number, any>();
      const rows: any[] = [];
      const touched: string[] = [];
      for (const id of todo) {
        try {
          const d = await tmdb(`/movie/${id}`, { append_to_response: "credits,keywords,release_dates" });
          const cid = Number(d?.belongs_to_collection?.id);
          if (cid && !collections.has(cid)) collections.set(cid, await tmdb(`/collection/${cid}`).catch(() => null));
          const mres = await deps.fetch(`https://api.mdblist.com/tmdb/movie/${id}?${new URLSearchParams({ apikey: mdbKey })}`, { headers: { accept: "application/json" } });
          if (mres.status === 429) break; // MDBList's daily limit: stop here, the next run carries on
          const film = toFilm(d, mres.ok ? await mres.json() : null, { bestPicture, collection: cid ? collections.get(cid) : null });
          if (film) rows.push({ id: film.id, data: film, updated_at: new Date(deps.now()).toISOString() });
          else touched.push(String(id));
        } catch { /* one bad movie never stops the rest */ }
      }
      // A movie that doesn't qualify is removed if we had it, so it stops being offered, and noted as skipped.
      if (touched.length) {
        await db(`club_films?id=in.(${touched.join(",")})`, { method: "DELETE" });
        await db("club_films_skipped?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(touched.map((id) => ({ id, at: new Date(deps.now()).toISOString() }))) });
      }
      if (rows.length) {
        const res = await db("club_films?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
        if (!res.ok) throw new Error(`Saving failed (${res.status})`);
      }
      const added = rows.filter((r) => !filmsHad.has(r.id)).length;
      const total = filmsHad.size + added - touched.filter((id) => filmsHad.has(id)).length;
      return reply({ added, refreshed: rows.length - added, skipped: touched.length, total, waiting: Math.max(0, missing.length - added - touched.length) });
    } catch (e) {
      console.log(JSON.stringify({ error: String((e as Error)?.message ?? e).slice(0, 300) }));
      return reply({ error: "The movie list update failed." }, 500);
    }
  };
}

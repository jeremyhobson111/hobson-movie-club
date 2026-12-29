// The live club's server (DEC-017). It runs the same rule files as practice mode (js/club/) on the one saved
// club record, and sends each person only their own view. It imports nothing from Deno or npm, so
// tests/club-server.check.mjs can run it under Node with a fake database, Seerr and push sender.
//
// POST { op, ... }:
//   tick                      the 5-minute timer (no login needed: it can only catch the club up to now)
//   view                      -> { view } for the signed-in member, or { member: false }
//   act { name, args }        -> { view } after doing something (rate, vote, pick, ...)
//   search { q }              -> { films } for the Golden Ticket and favorites (unknown titles are looked up on TMDB and added)
//   setup { memberIds }       admins only, once: start the club with these members
//   addMember { userId }      admins only: someone joins (they get the season's last turn)
//   avatars                   -> { avatars: { memberId: picture } } for members of the club
//   setAvatar { image }       save (or with null, remove) your own profile picture
//   matchFavorites            admins only: fill in members' top 3 from the survey (also done at setup)
//   status                    admins only: started?, members, movie count, and movies per category
import { newClub, addMember, startClub, act, tick, plexDue, applyPlex, watched, wantsPush, ClubError } from "../../../js/club/engine.js";
import { viewFor } from "../../../js/club/view.js";
import { SETTINGS } from "../../../js/club/settings.js";
import { localParts } from "../../../js/club/time.js";
import { CATEGORIES, PEOPLE } from "../../../js/club/categories.js";
import { filmsFor, watchable } from "../../../js/club/draw.js";
import { favoritesFromAnswers } from "../../../js/club/favorites.js";
import { seerrFrom, requestMovie } from "../_shared/seerr.ts";
import { toFilm } from "../club-films/film.ts";

const ALLOWED_ORIGINS = [
  "https://hobsonmovieclub.com",
  "https://www.hobsonmovieclub.com",
  "https://jeremyhobson111.github.io",
  "http://localhost:8000",
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
export type Deps = {
  env: (name: string) => string | undefined;
  fetch: typeof fetch;
  send: (sub: Subscription, payload: string, opts: { TTL: number }) => Promise<unknown>;
  now: () => number;
  rng: () => number;
};

class Busy extends Error {}

// How often a save is tried when others keep saving first, and the longest pause (ms) before each new try. The
// pause is random and grows, so several people tapping at once spread out instead of colliding again.
const SAVE_TRIES = 12;
const pause = (attempt: number) => new Promise((done) => setTimeout(done, Math.random() * Math.min(100 * (attempt + 1), 600)));

export function makeHandler(deps: Deps) {
  // The movie list rarely changes, so a warm server keeps it for 10 minutes instead of reloading it per call.
  let films: { at: number; byId: Record<string, any> } | null = null;

  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin") ?? "";
    const headers = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    };
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply({ error: "Use POST." }, 405);

    const url = deps.env("SUPABASE_URL");
    const service = deps.env("SUPABASE_SERVICE_ROLE_KEY");
    const anon = deps.env("SUPABASE_ANON_KEY");
    if (!url || !service || !anon) return reply({ error: "The server is not set up." }, 500);

    let input: any;
    try { input = await req.json(); } catch { return reply({ error: "Bad request." }, 400); }
    const op = String(input?.op ?? "");

    const db = (path: string, init: RequestInit = {}) => deps.fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });

    // Who is calling. The function runs with verify_jwt off (so the timer can call it), so the login token is
    // checked here by asking Supabase Auth, which verifies it properly.
    async function caller(): Promise<string | null> {
      const auth = req.headers.get("authorization") ?? "";
      if (!/^Bearer \S+$/i.test(auth)) return null;
      const res = await deps.fetch(`${url}/auth/v1/user`, { headers: { apikey: anon!, Authorization: auth } });
      if (!res.ok) return null;
      const user = await res.json().catch(() => null);
      return typeof user?.id === "string" && UUID.test(user.id) ? user.id : null;
    }

    async function loadFilms() {
      if (films && deps.now() - films.at < 10 * 60e3) return films.byId;
      const byId: Record<string, any> = {};
      for (let from = 0; ; from += 1000) {
        const res = await db(`club_films?select=data&order=id&offset=${from}&limit=1000`);
        if (!res.ok) throw new Error("Couldn't load the movie list.");
        const rows = await res.json();
        for (const { data } of rows) byId[data.id] = data;
        if (rows.length < 1000) break;
      }
      films = { at: deps.now(), byId };
      return byId;
    }

    async function load(): Promise<{ state: any; version: number } | null> {
      const res = await db("club_state?select=data,version&id=eq.1");
      if (!res.ok) throw new Error("Couldn't load the club.");
      const [row] = await res.json();
      return row ? { state: row.data, version: row.version } : null;
    }

    // Saves only if nobody else saved since we loaded; otherwise the whole step is redone on fresh data.
    async function save(state: any, version: number) {
      const res = await db(`club_state?id=eq.1&version=eq.${version}`, {
        method: "PATCH", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ data: state, version: version + 1, updated_at: new Date(deps.now()).toISOString() }),
      });
      if (!res.ok) throw new Error("Couldn't save the club.");
      if (!(await res.json()).length) throw new Busy();
    }

    const ctxFor = (byId: Record<string, any>) => {
      const now = deps.now();
      return { s: SETTINGS, films: byId, now, rng: deps.rng, year: Number(localParts(now, SETTINGS.timeZone).day.slice(0, 4)) };
    };

    // The club's list holds the best-known movies, so a newer or less-known favorite may be missing. When a search
    // finds little, TMDB's own search is asked, and each real match (up to 3, with some ratings so junk is skipped)
    // is filled in like the hourly job does it (TMDB details + MDBList scores) and saved to the list. Movies that
    // don't qualify (no scores, a short, a TV movie) are simply not added. Needs the same secrets as club-films.
    async function addFromTmdb(typed: string, byId: Record<string, any>): Promise<any[]> {
      const token = deps.env("TMDB_READ_TOKEN");
      const mdbKey = deps.env("MDBLIST_API_KEY");
      if (!token || !mdbKey) return [];
      const get = async (path: string, params: Record<string, string> = {}) => {
        const res = await deps.fetch(`https://api.themoviedb.org/3${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}`, accept: "application/json" } });
        if (!res.ok) throw new Error(`TMDB ${res.status}`);
        return res.json();
      };
      const found = (await get("/search/movie", { query: typed, include_adult: "false" })).results ?? [];
      const rows: any[] = [];
      // Movies not in the list yet, plus listed ones still missing their release dates (the hourly job is slowly
      // filling those in, and until then a recent movie can't be shown). Best known first, so the right one is looked up.
      const wanted = found.filter((x: any) => Number(x.vote_count) >= 25 && !byId[String(x.id)]?.dates)
        .sort((x: any, y: any) => Number(y.vote_count) - Number(x.vote_count));
      for (const m of wanted.slice(0, 3)) {
        try {
          const d = await get(`/movie/${m.id}`, { append_to_response: "credits,keywords,release_dates" });
          const cid = Number(d?.belongs_to_collection?.id);
          const collection = cid ? await get(`/collection/${cid}`).catch(() => null) : null;
          const mres = await deps.fetch(`https://api.mdblist.com/tmdb/movie/${m.id}?${new URLSearchParams({ apikey: mdbKey })}`, { headers: { accept: "application/json" } });
          if (mres.status === 429) break; // MDBList's daily limit
          const film = toFilm(d, mres.ok ? await mres.json() : null, { bestPicture: new Set(), collection });
          if (film) rows.push({ id: film.id, data: film, updated_at: new Date(deps.now()).toISOString() });
        } catch { /* one bad movie never stops the rest */ }
      }
      if (rows.length) {
        const res = await db("club_films?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
        if (!res.ok) throw new Error("Couldn't save the movies.");
        for (const r of rows) byId[r.id] = r.data; // byId is the cached list, so they show up straight away
      }
      return rows;
    }

    // Movies that need looking up: ask Seerr for each (requesting it if nobody has), then record the answer.
    async function checkPlex(state: any, ctx: any) {
      const seerr = seerrFrom(deps.env, deps.fetch);
      for (const r of plexDue(state, ctx)) {
        const tmdbId = Number(ctx.films[r.filmId]?.tmdbId);
        let status = "failed";
        if (seerr && tmdbId) {
          try {
            const got = await requestMovie(seerr, tmdbId);
            status = got.status === "available" ? "available" : got.status === "processing" ? "processing" : "requested";
          } catch { /* stays "failed": the admin hears about it */ }
        }
        applyPlex(state, ctx, r.id, status);
      }
    }

    // Fills in each member's top 3 from what they typed in the survey (question 3), for anyone with fewer than 3.
    async function matchFavorites(state: any, ctx: any) {
      const res = await db("survey_responses?select=user_id,answers");
      if (!res.ok) return { readable: false, matched: 0, people: 0, unmatched: [] as { name: string; title: string }[] };
      const unmatched: { name: string; title: string }[] = [];
      let matched = 0, people = 0;
      for (const row of await res.json()) {
        const m = state.members[row.user_id];
        if (!m?.active || m.favorites.length >= 3) continue;
        const { ids, unmatched: no } = favoritesFromAnswers(row.answers?.["3"], ctx.films);
        const merged = [...new Set([...m.favorites, ...ids])].slice(0, 3);
        if (merged.length > m.favorites.length) { matched += merged.length - m.favorites.length; people += 1; m.favorites = merged; }
        for (const title of no) unmatched.push({ name: m.name, title });
      }
      return { readable: true, matched, people, unmatched };
    }

    // Who has just finished the movie being watched? Plex's "finished" events (from the webhook), matched to
    // each member's linked accounts (by Plex id, or by name when the link has no id). watched() sends each once.
    async function checkWatched(state: any, ctx: any) {
      for (const r of state.rounds.filter((x: any) => x.filmId && !x.done.scores)) {
        const tmdbId = Number(ctx.films[r.filmId]?.tmdbId);
        if (!tmdbId) continue;
        const res = await db(`plex_events?select=plex_account_id,plex_account_title&event=eq.media.scrobble&tmdb_id=eq.${tmdbId}&received_at=gte.${encodeURIComponent(new Date(r.pickedAt).toISOString())}`);
        const events = res.ok ? await res.json() : [];
        if (!events.length) continue;
        const ares = await db("plex_accounts?select=member_id,plex_user_id,plex_name");
        for (const a of ares.ok ? await ares.json() : []) {
          if (!state.members[a.member_id]) continue;
          const mine = events.some((e: any) => (a.plex_user_id != null ? a.plex_user_id === e.plex_account_id : a.plex_name.toLowerCase() === String(e.plex_account_title ?? "").toLowerCase()));
          if (mine) watched(state, ctx, r.id, a.member_id);
        }
      }
    }

    // New notifications go to phones too. notification_log's once-only rule means a repeat attempt sends nothing.
    async function push(before: any, after: any) {
      const seen = new Set(Object.values(before?.inbox ?? {}).flat().map((n: any) => n.id));
      for (const [uid, list] of Object.entries(after.inbox ?? {}) as [string, any[]][]) {
        for (const n of list.filter((x) => !seen.has(x.id))) {
          if (!wantsPush(after.members[uid], n.kind)) continue;
          const claim = await db("notification_log", {
            method: "POST", headers: { Prefer: "return=representation" },
            body: JSON.stringify({ user_id: uid, kind: n.kind.slice(0, 40), dedupe_key: n.id.slice(uid.length + 1, uid.length + 101), title: n.title.slice(0, 120), body: n.body.slice(0, 300) }),
          });
          if (!claim.ok) continue; // 409: already sent
          const [row] = await claim.json();
          const subs = await (await db(`push_subscriptions?select=id,endpoint,p256dh,auth&user_id=eq.${uid}`)).json().catch(() => []);
          const payload = JSON.stringify({ title: n.title, body: n.body, url: `club.html?live#/${n.route ?? "home"}`, tag: n.kind });
          let sent = 0, failed = 0;
          for (const s of subs) {
            try { await deps.send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 }); sent += 1; } catch (e) {
              failed += 1;
              const code = (e as { statusCode?: number })?.statusCode;
              if (code === 404 || code === 410) await db(`push_subscriptions?id=eq.${s.id}`, { method: "DELETE" });
            }
          }
          if (row) await db(`notification_log?id=eq.${row.id}`, { method: "PATCH", body: JSON.stringify({ devices_sent: sent, devices_failed: failed }) });
        }
      }
    }

    // Load, change, save, push. Redone on fresh data (up to SAVE_TRIES times) if someone else saved in between.
    async function change(fn: (state: any, ctx: any) => Promise<unknown> | unknown) {
      for (let attempt = 0; ; attempt++) {
        const found = await load();
        if (!found) return { state: null, ctx: null };
        const ctx = ctxFor(await loadFilms());
        const before = structuredClone(found.state);
        const state = found.state;
        await fn(state, ctx);
        tick(state, ctx);
        await checkPlex(state, ctx);
        await checkWatched(state, ctx);
        if (JSON.stringify(state) === JSON.stringify(before)) return { state, ctx };
        try {
          await save(state, found.version);
        } catch (e) {
          if (e instanceof Busy && attempt < SAVE_TRIES - 1) { await pause(attempt); continue; }
          throw e instanceof Busy ? new Error("The club is busy. Try again in a moment.") : e;
        }
        await push(before, state).catch(() => {}); // a push failure never undoes a saved change
        return { state, ctx };
      }
    }

    async function isAdmin(uid: string) {
      const res = await db(`admins?select=user_id&user_id=eq.${uid}`);
      return res.ok && (await res.json()).length > 0;
    }

    try {
      if (op === "tick") {
        await change(() => {});
        return reply({ ok: true });
      }

      const uid = await caller();
      if (!uid) return reply({ error: "Please sign in." }, 401);

      if (op === "view" || op === "act") {
        const { state, ctx } = await change((state, ctx) => {
          if (op === "act" && state.members[uid]?.active) act(state, ctx, uid, String(input?.name ?? ""), input?.args ?? {});
        });
        if (!state) return reply({ started: false, admin: await isAdmin(uid) });
        if (!state.members[uid]?.active) return reply({ started: true, member: false });
        return reply({ view: viewFor(state, uid, ctx) });
      }

      if (op === "search") {
        const typed = String(input?.q ?? "").trim().toLowerCase();
        if (typed.length < 2) return reply({ films: [] });
        const byId = await loadFilms();
        const sctx = ctxFor(byId);
        const order = (a: any, b: any) => Number(b.title.toLowerCase().startsWith(typed)) - Number(a.title.toLowerCase().startsWith(typed)) || b.fame - a.fame;
        const ours = (): any[] => Object.values(byId).filter((f: any) => f.title.toLowerCase().includes(typed) && watchable(f, sctx)).sort(order);
        const list = ours();
        // Few matches in the club's list? Look the title up on TMDB and add real movies to the list (see addFromTmdb).
        if (list.length < 5 && typed.length >= 3) {
          const added = await addFromTmdb(typed, byId).catch(() => []);
          if (added.length) return reply({ films: ours().slice(0, 8) });
        }
        return reply({ films: list.slice(0, 8) });
      }

      // Profile pictures live in their own table, only ever sent to people in the club.
      if (op === "avatars" || op === "setAvatar") {
        const found = await load();
        if (!found?.state.members[uid]?.active) return reply({ error: "You’re not a member of the club." }, 403);
        if (op === "avatars") {
          const res = await db("club_avatars?select=member_id,image");
          if (!res.ok) throw new Error("Couldn't load the pictures.");
          return reply({ avatars: Object.fromEntries((await res.json()).map((r: any) => [r.member_id, r.image])) });
        }
        const image = input?.image ?? null;
        // Only a small JPEG (the app shrinks it first), so nothing else can be smuggled onto the page.
        if (image !== null && !(typeof image === "string" && image.length <= 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))) {
          return reply({ error: "That picture can’t be used. Try a different one." }, 400);
        }
        const res = image === null
          ? await db(`club_avatars?member_id=eq.${uid}`, { method: "DELETE" })
          : await db("club_avatars?on_conflict=member_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ member_id: uid, image, updated_at: new Date(deps.now()).toISOString() }) });
        if (!res.ok) throw new Error("Couldn't save the picture.");
        return reply({ ok: true });
      }

      if (op === "matchFavorites") {
        if (!(await isAdmin(uid))) return reply({ error: "Admins only." }, 403);
        let report: any = null;
        const { state } = await change(async (state, ctx) => { report = await matchFavorites(state, ctx); });
        return state ? reply(report) : reply({ error: "The club hasn't started yet." }, 409);
      }

      // For the admin page's Club tab: is the club running, and does the movie list have enough for every category?
      if (op === "status") {
        if (!(await isAdmin(uid))) return reply({ error: "Admins only." }, 403);
        const ctx = ctxFor(await loadFilms());
        const found = await load();
        const blank = newClub();
        const d = SETTINGS.draw;
        const categories = CATEGORIES.filter((c: any) => !c.small).map((c: any) => {
          if (c.field) {
            const ready = PEOPLE[c.id].filter((person: string) => filmsFor(blank, "", { cat: c.id, person }, ctx).length >= d.minPersonFilms).length;
            return { label: `${c.label}s`, icon: c.icon, count: ready, needed: 2, unit: "people" };
          }
          return { label: c.label, icon: c.icon, count: filmsFor(blank, "", { cat: c.id }, ctx).length, needed: d.minFilms, unit: "movies" };
        });
        return reply({
          started: Boolean(found), films: Object.keys(ctx.films).length, categories,
          members: found ? Object.values(found.state.members).filter((m: any) => m.active).map((m: any) => m.id) : [],
          season: found ? found.state.seasons.at(-1)?.number ?? null : null,
        });
      }

      if (op === "setup" || op === "addMember") {
        if (!(await isAdmin(uid))) return reply({ error: "Admins only." }, 403);
        const ids: string[] = op === "setup" ? input?.memberIds : [input?.userId];
        if (!Array.isArray(ids) || !ids.length || ids.length > 50 || !ids.every((i) => typeof i === "string" && UUID.test(i))) return reply({ error: "Choose the members." }, 400);
        const mres = await db(`members?select=user_id,display_name,email&user_id=in.(${ids.join(",")})`);
        const ares = await db("admins?select=user_id");
        if (!mres.ok || !ares.ok) throw new Error("Couldn't read the member list.");
        const people = await mres.json();
        const admins = new Set((await ares.json()).map((a: any) => a.user_id));
        if (people.length !== ids.length) return reply({ error: "Some of those people aren't members yet." }, 400);
        // The name shown in the club: one an admin set, else the name they gave in the survey, else their email's first part.
        const sres = await db("survey_responses?select=user_id,display_name");
        const surveyName = new Map<string, string>((sres.ok ? await sres.json() : []).map((s: any) => [s.user_id, s.display_name]));
        const nameOf = (p: any) => (p.display_name || surveyName.get(p.user_id) || p.email.split("@")[0] || "Member").slice(0, 40);

        if (op === "setup") {
          if (await load()) return reply({ error: "The club has already started." }, 409);
          const ctx = ctxFor(await loadFilms());
          if (Object.keys(ctx.films).length < 50) return reply({ error: "The movie list isn't ready yet." }, 409);
          const state = newClub();
          for (const p of people) addMember(state, { id: p.user_id, name: nameOf(p), isAdmin: admins.has(p.user_id) });
          await matchFavorites(state, ctx); // before the first draw, so Family Favorites can be offered from week one
          startClub(state, ctx);
          const res = await db("club_state", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ id: 1, version: 1, data: state }) });
          if (!res.ok) return reply({ error: "The club has already started." }, 409);
          await push(newClub(), state).catch(() => {});
          return reply({ view: viewFor(state, uid, ctx) });
        }
        const { state } = await change((state) => {
          const p = people[0];
          if (state.members[p.user_id]) state.members[p.user_id].active = true; // welcome back
          else addMember(state, { id: p.user_id, name: nameOf(p), isAdmin: admins.has(p.user_id) });
        });
        return state ? reply({ ok: true }) : reply({ error: "The club hasn't started yet." }, 409);
      }

      return reply({ error: "Unknown request." }, 400);
    } catch (e) {
      if (e instanceof ClubError) return reply({ error: e.message }, 400);
      console.log(JSON.stringify({ op, error: String((e as Error)?.message ?? e).slice(0, 300) }));
      return reply({ error: (e as Error)?.message?.startsWith("Couldn't") || (e as Error)?.message?.startsWith("The club") ? (e as Error).message : "Something went wrong." }, 500);
    }
  };
}

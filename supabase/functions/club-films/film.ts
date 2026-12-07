// Turns what TMDB and MDBList say about a movie into a club movie, in the shape the rules expect
// (js/club/categories.js). Pure: no network, so tests/club-films.check.mjs can feed it made-up answers.

// TMDB genre names -> our genre ids. Sports and Musical have no TMDB genre, so keywords decide those.
const GENRES: Record<string, string> = {
  Action: "action", Comedy: "comedy", Thriller: "thriller", "Science Fiction": "scifi", Adventure: "adventure",
  Fantasy: "adventure", Mystery: "mystery", Crime: "mystery", Romance: "romance", War: "war", History: "war",
  Western: "western", Animation: "animation", Horror: "horror", Documentary: "documentary",
};
const SPORTS = /\b(sports?|boxing|boxer|baseball|basketball|american football|football|soccer|ice hockey|hockey|tennis|golf|car racing|racing|olympics?|wrestling|surfing|skateboarding|figure skating|swimming|cycling)\b/i;
const MUSICAL = /\bmusical\b/i;
const TRUE = /based on (a )?true (story|events)|based on real (person|people|events)|biography|biopic|historical figure/i;
const BOOK = /based on (novel|book|short story|memoir|children'?s book|young adult novel|novella)/i;

// How well known a movie is, from how many people rated it on TMDB. 1 = hidden gem, 3 = everybody knows it.
export const FAME = { known: 2000, famous: 8000 };
export const fameOf = (votes: number) => (votes >= FAME.famous ? 3 : votes >= FAME.known ? 2 : 1);

// MDBList: { ratings: [{ source, value, score }] }. The audience score has gone by more than one name.
export function scoresFrom(mdb: any): { critic: number | null; audience: number | null; imdb: number | null } {
  const list = Array.isArray(mdb?.ratings) ? mdb.ratings : [];
  const pick = (names: string[]) => {
    for (const name of names) {
      const r = list.find((x: any) => x?.source === name);
      for (const v of [r?.value, r?.score]) {
        const n = v == null || v === "" ? NaN : Number(v);
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
    return null;
  };
  return { critic: pick(["tomatoes"]), audience: pick(["tomatoesaudience", "popcorn", "audience"]), imdb: pick(["imdb"]) };
}

// The collection a movie belongs to decides "sequel" (not the first) and "franchise" (the first of 2+).
export function seriesTags(tmdbId: number, collection: any): string[] {
  const parts = (collection?.parts ?? []).filter((p: any) => /^\d{4}-/.test(p?.release_date ?? "") && p.release_date <= new Date().toISOString().slice(0, 10));
  if (parts.length < 2) return [];
  parts.sort((a: any, b: any) => a.release_date.localeCompare(b.release_date));
  return parts[0].id === tmdbId ? ["franchise"] : ["sequel"];
}

// d: TMDB /movie/{id} with credits, keywords and release_dates appended. Returns null for movies the club
// shouldn't offer (TV movies, shorts, unreleased, or no scores at all).
export function toFilm(d: any, mdb: any, { bestPicture, collection }: { bestPicture: Set<number>; collection?: any }) {
  const id = Number(d?.id);
  const year = Number(String(d?.release_date ?? "").slice(0, 4));
  if (!id || !d?.title || !year || year > new Date().getFullYear()) return null;
  const tmdbGenres: string[] = (d.genres ?? []).map((g: any) => g?.name);
  if (tmdbGenres.includes("TV Movie") || !(d.runtime >= 60)) return null;

  const words: string = (d.keywords?.keywords ?? []).map((k: any) => k?.name ?? "").join("; ");
  const genres = [...new Set(tmdbGenres.map((g) => GENRES[g]).filter(Boolean))];
  if (SPORTS.test(words)) genres.push("sports");
  if (MUSICAL.test(words)) genres.push("musical");

  const tags = [...seriesTags(id, collection)];
  if (bestPicture.has(id)) tags.push("bestpic");
  if (TRUE.test(words)) tags.push("true");
  if (BOOK.test(words)) tags.push("book");

  const scores = scoresFrom(mdb);
  // No Rotten Tomatoes audience score? IMDb's (out of 10) stands in, so good movies aren't dropped by the floor.
  const audience = scores.audience ?? (scores.imdb ? Math.round(scores.imdb * 10) : null);
  if (scores.critic == null && audience == null) return null;

  // Release types: 4 = digital, 5 = physical. The first one that exists (US first) says when it could be watched at home.
  const all = (d.release_dates?.results ?? []) as any[];
  const homeDates = (list: any[]) => list.flatMap((c) => c?.release_dates ?? []).filter((x: any) => x?.type === 4 || x?.type === 5)
    .map((x: any) => Date.parse(x?.release_date)).filter((n: number) => Number.isFinite(n));
  const usHome = homeDates(all.filter((r) => r?.iso_3166_1 === "US"));
  const anyHome = homeDates(all);
  const home = (usHome.length ? usHome : anyHome).sort((a, b) => a - b)[0] ?? null;
  const released = Date.parse(d.release_date);
  const us = all.find((r: any) => r?.iso_3166_1 === "US");
  const certification = (us?.release_dates ?? []).map((r: any) => r?.certification).find((c: string) => c) ?? "";
  const story = String(d.overview ?? "").split(/(?<=[.!?])\s/)[0].slice(0, 160);

  return {
    id: String(id), tmdbId: id, title: String(d.title), year, runtime: d.runtime, certification, story,
    released: Number.isFinite(released) ? released : null, home, dates: 1,
    genres, tags,
    directors: (d.credits?.crew ?? []).filter((c: any) => c?.job === "Director").map((c: any) => c.name).slice(0, 3),
    actors: (d.credits?.cast ?? []).slice(0, 8).map((c: any) => c.name),
    critic: scores.critic, audience, imdb: scores.imdb, fame: fameOf(Number(d.vote_count) || 0),
    poster: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : null,
  };
}

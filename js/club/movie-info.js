// Real posters, cast and trailers for club movies (practice and real), from our existing movie lookup (read-only).
// It needs a signed-in person. Without one, or if a lookup fails, the app shows its own title cards instead.
import { callFunction } from "../supabase.js";

// Returns info(film): what we know so far (or null). The first call for a film starts a lookup; onReady runs when
// any lookup finishes, and film.poster is filled in. `call` can be swapped out in tests.
export function makeInfo({ session, onReady, call = callFunction }) {
  const known = new Map();
  let queue = Promise.resolve();

  async function ask(params) {
    const r = await call(session, "tmdb", { params });
    session = r.session;
    return r.data;
  }
  async function lookUp(film) {
    let id = film.tmdbId ? String(film.tmdbId) : null; // real club movies know their TMDB id; practice ones are found by title and year
    if (!id) {
      const { results } = await ask({ action: "search", q: film.title });
      const match = results.find((m) => m.year === String(film.year));
      if (!match) return;
      id = String(match.id);
    }
    const { movie } = await ask({ action: "movie", id });
    known.set(film.id, movie);
    film.poster ??= movie.poster;
    onReady();
  }

  // The movie's own Plex address (from Seerr), for "Open Plex". Same one-at-a-time queue as above.
  const links = new Map();
  function plex(film) {
    if (!session || !film.tmdbId) return null;
    if (!links.has(film.id)) {
      links.set(film.id, null);
      queue = queue.then(async () => {
        const r = await call(session, "seerr", { params: { id: String(film.tmdbId) } });
        session = r.session;
        if (!r.data.plexUrl) return;
        links.set(film.id, r.data.plexUrl);
        onReady();
      }).catch(() => {});
    }
    return links.get(film.id);
  }

  function info(film) {
    if (!session) return null;
    if (!known.has(film.id)) {
      known.set(film.id, null); // asked once: a failure isn't retried until the page is reloaded
      // One at a time, so a page with five movies doesn't flood the lookup (or refresh the login five times at once).
      queue = queue.then(() => lookUp(film)).catch(() => {});
    }
    return known.get(film.id);
  }
  info.plex = plex;
  return info;
}

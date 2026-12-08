// The list of movies the club has picked, for the script on the owner's Plex server (scripts/unraid/).
//   GET with header x-club-key: <CLUB_PICKS_KEY>  ->  { movies: [{ tmdbId, title, year }] }
// Movie titles only: no names, ratings or anything else about members. Read-only.

// Compare secrets without stopping at the first wrong character.
function sameSecret(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function makeHandler({ env, fetch }) {
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

  return async (req) => {
    const secret = env("CLUB_PICKS_KEY") ?? "";
    if (!secret || !sameSecret(secret, req.headers.get("x-club-key") ?? "")) return reply({ error: "Unauthorized" }, 401);
    if (req.method !== "GET") return reply({ error: "Use GET." }, 405);

    const url = env("SUPABASE_URL");
    const key = env("SUPABASE_SERVICE_ROLE_KEY");
    const read = async (path) => {
      const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
      if (!res.ok) throw new Error(`database ${res.status}`);
      return res.json();
    };

    try {
      const [row] = await read("club_state?select=data&id=eq.1");
      const ids = [...new Set((row?.data?.rounds ?? []).map((r) => r.filmId).filter(Boolean).map(String))]
        .filter((id) => /^[\w-]{1,40}$/.test(id));
      const films = ids.length ? await read(`club_films?select=data&id=in.(${ids.join(",")})`) : [];
      const movies = films.map(({ data }) => ({ tmdbId: data.tmdbId, title: data.title, year: data.year }))
        .filter((m) => Number.isSafeInteger(m.tmdbId));
      return reply({ movies });
    } catch {
      return reply({ error: "Something went wrong." }, 500);
    }
  };
}

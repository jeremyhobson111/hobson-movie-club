// Talking to the owner's Seerr. Shared so the `seerr` function uses it now and the club's server code can
// reuse it later (asking for a picked movie automatically). Imports nothing, so Node tests can run it.

// Seerr's media status numbers (mediaInfo.status). No mediaInfo at all means nobody asked yet.
const STATUS: Record<number, string> = { 2: "requested", 3: "processing", 4: "partial", 5: "available" };

export type Seerr = { base: string; key: string; fetch: typeof fetch };
export type Status = { status: string; plexUrl: string | null };
export class SeerrError extends Error {
  code: number;
  constructor(message: string, code: number) { super(message); this.code = code; }
}

export function seerrFrom(env: (name: string) => string | undefined, f: typeof fetch): Seerr | null {
  const base = (env("SEERR_URL") ?? "").replace(/\/+$/, "");
  const key = env("SEERR_API_KEY") ?? "";
  return base && key ? { base, key, fetch: f } : null;
}

async function call(s: Seerr, path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await s.fetch(`${s.base}/api/v1/${path}`, {
      ...init,
      headers: { "X-Api-Key": s.key, accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) },
    });
  } catch {
    // Network failure: the owner's server is probably off or unreachable.
    throw new SeerrError("Couldn't reach Seerr.", 502);
  }
}

export async function movieStatus(s: Seerr, tmdbId: number): Promise<Status> {
  const res = await call(s, `movie/${tmdbId}`);
  if (res.status === 404) throw new SeerrError("Seerr doesn't know this movie.", 404);
  if (!res.ok) throw new SeerrError(`Seerr error (${res.status}).`, 502);
  const info = (await res.json())?.mediaInfo;
  // Seerr calls the movie's Plex address mediaUrl; the older Overseerr called it plexUrl.
  const url = info?.mediaUrl ?? info?.plexUrl;
  const plexUrl = typeof url === "string" && /^https?:\/\//.test(url) ? url : null;
  return { status: STATUS[info?.status] ?? "not_requested", plexUrl };
}

// Asks Seerr for the movie unless it's already on Plex or on its way. Always the regular (not 4K) copy:
// the owner's Seerr has a default Radarr for each. Requests made with the API key count as the Seerr
// admin's, so Seerr approves them and Radarr starts looking straight away.
//   -> { status, plexUrl, asked: true when this call made a new request }
export async function requestMovie(s: Seerr, tmdbId: number): Promise<Status & { asked: boolean }> {
  const now = await movieStatus(s, tmdbId);
  if (now.status !== "not_requested") return { ...now, asked: false };
  const res = await call(s, "request", { method: "POST", body: JSON.stringify({ mediaType: "movie", mediaId: tmdbId, is4k: false }) });
  // 409: someone asked in the moment between the check and the request. Same outcome.
  if (res.status === 409) return { status: "requested", plexUrl: null, asked: false };
  if (!res.ok) throw new SeerrError(`Seerr refused the request (${res.status}).`, 502);
  // Request status 1 = waiting for approval, 2 = approved, 3 = declined.
  const made = await res.json().catch(() => null);
  if (made?.status === 3) throw new SeerrError("Seerr declined the request.", 502);
  return { status: made?.status === 1 ? "pending_approval" : "requested", plexUrl: null, asked: true };
}

export type SeerrUser = { plexId: number; name: string; email: string };
// Seerr's users who signed in with Plex, for matching them to club members. Seerr only includes email and
// plexId when the caller may manage users, which the admin API key can. Nothing else about them is passed on.
export async function plexUsers(s: Seerr): Promise<SeerrUser[]> {
  const out: SeerrUser[] = [];
  for (let skip = 0; skip < 500; skip += 100) {
    const res = await call(s, `user?take=100&skip=${skip}`);
    if (!res.ok) throw new SeerrError(`Seerr error (${res.status}).`, 502);
    const rows = (await res.json())?.results ?? [];
    for (const u of rows) {
      const plexId = Number(u?.plexId);
      const name = String(u?.plexUsername || u?.username || u?.displayName || "").slice(0, 100);
      if (Number.isInteger(plexId) && plexId > 0 && name) out.push({ plexId, name, email: String(u?.email ?? "").toLowerCase() });
    }
    if (rows.length < 100) break;
  }
  return out;
}

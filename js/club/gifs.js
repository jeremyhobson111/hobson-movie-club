// GIF search through KLIPY (DEC-016). KLIPY's rules say searches must come straight from the member's
// browser, not through our server, so the app key is public by design (like the Supabase publishable key).
// Its rules also say: show results in the order given, load the pictures from KLIPY's own links (we save
// only the link, never a copy), and the search box must say "Search KLIPY".
export const KLIPY_KEY = "vrV155kMP9Ydo0u3jP0RFK0unwLOB5jTKynkBtJuFkA0oyvFosSLZPvXvX1Qoev1"; // Paste the key from partner.klipy.com here. Empty = GIF search is off.
export const GIF_HOSTS = ["static.klipy.com", "static.klipy.co"];
const BASE = "https://api.klipy.com/api/v1";
// No content filter (the owner's choice). "low", "medium" or "high" would hide more; Partner Panel blocks still apply.
const FILTER = "off";

// Turn one page of KLIPY results into what the picker needs. Pure, so it can be tested without the network.
export function readGifs(json) {
  const page = json?.data;
  const items = Array.isArray(page?.data) ? page.data : [];
  const pick = (file, sizes) => {
    for (const size of sizes) for (const kind of ["webp", "gif"]) {
      const f = file?.[size]?.[kind];
      if (typeof f?.url === "string" && isKlipyUrl(f.url)) return f;
    }
    return null;
  };
  const gifs = items.map((x) => {
    const preview = pick(x.file, ["sm", "xs", "md"]);
    const full = pick(x.file, ["md", "sm", "hd"]);
    return preview && full ? { slug: String(x.slug ?? ""), title: String(x.title ?? ""), preview: preview.url, url: full.url, width: full.width, height: full.height } : null;
  }).filter(Boolean);
  return { gifs, more: Boolean(page?.has_next) };
}

export function isKlipyUrl(src) {
  try { const u = new URL(src); return u.protocol === "https:" && GIF_HOSTS.includes(u.hostname); } catch { return false; }
}

// A random id per device, not the member's account id: KLIPY wants a steady id per person, and it
// doesn't need to know who anyone is.
function deviceId() {
  try {
    let id = localStorage.getItem("hmc-gif-id");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem("hmc-gif-id", id); }
    return id;
  } catch { return "anonymous"; }
}

export const gifSearchOn = () => Boolean(KLIPY_KEY);

// q empty = trending. Returns { gifs, more }. Throws a friendly Error on failure.
export async function findGifs(q, page = 1, { key = KLIPY_KEY, fetcher = fetch } = {}) {
  const params = new URLSearchParams({ page, per_page: 24, customer_id: deviceId(), locale: "us", content_filter: FILTER, format_filter: "webp,gif" });
  const term = q.trim();
  if (term) params.set("q", term);
  let res;
  try { res = await fetcher(`${BASE}/${encodeURIComponent(key)}/gifs/${term ? "search" : "trending"}?${params}`); } catch { throw new Error("Couldn’t reach the GIF search. Check your connection."); }
  if (res.status === 429) throw new Error("Too many GIF searches this hour. Try again in a bit.");
  if (!res.ok) throw new Error("The GIF search isn’t working right now.");
  return readGifs(await res.json());
}

// Tells KLIPY a GIF was used (their "share" count). Fire and forget: it never blocks saving a review.
export function gifChosen(slug, q, { key = KLIPY_KEY, fetcher = fetch } = {}) {
  if (!key || !slug) return;
  fetcher(`${BASE}/${encodeURIComponent(key)}/gifs/share/${encodeURIComponent(slug)}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ customer_id: deviceId(), q: q.trim() }),
  }).catch(() => {});
}

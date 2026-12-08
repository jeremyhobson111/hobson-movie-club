// Shared setup: practice club at phone size, real posters served from posters.txt, no network to Supabase.
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
const posters = fs.readFileSync(path.join(here, "posters.txt"), "utf8").trim().split("\n").map((l) => {
  const [title, year, file] = l.trim().split("|");
  return { title, year, file };
});
// Story, cast, scene picture and trailer address for the same movies (from our movie lookup).
const details = JSON.parse(fs.readFileSync(path.join(here, "movies.json"), "utf8"));
const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9]+/g, " ").trim();

export const BASE = "http://localhost:8000";
export const W = 390, H = 780, DPR = 2;

export async function launch({ headless = true } = {}) {
  const browser = await chromium.launch({ channel: "chrome", headless, args: ["--hide-scrollbars", "--force-device-scale-factor=2"] });
  const context = await browser.newContext({
    viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: false,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    timezoneId: "America/Los_Angeles", locale: "en-US", serviceWorkers: "block",
  });
  await context.addInitScript(() => {
    // Same draws every run, so the narration always matches the screen.
    let seed = 20261207; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    if (location.pathname.endsWith("/") || location.pathname.endsWith("index.html")) { localStorage.removeItem("hmc-session"); return; }
    if (!localStorage.getItem("hmc-session")) localStorage.setItem("hmc-session", JSON.stringify({ access_token: "video", refresh_token: "video", user_id: "video", email: "video@example.com" }));
  });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS" };
  await context.route("https://bfpjetztwfcwzcjfxakx.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const f = route.fulfill.bind(route);
    route = { fulfill: (o) => f({ ...o, headers: { ...cors, ...(o.headers ?? {}) } }) };
    if (method === "OPTIONS") return route.fulfill({ status: 204, body: "" });
    if (url.pathname.endsWith("/auth/v1/otp")) return route.fulfill({ json: {} }); // "email sent", nothing really sent
    if (url.pathname.endsWith("/functions/v1/tmdb")) {
      const action = url.searchParams.get("action");
      if (action === "search") {
        const q = norm(url.searchParams.get("q") ?? "");
        const results = posters.map((p, i) => ({ ...p, i })).filter((p) => norm(p.title) === q).map((p) => ({ id: p.i + 1, year: p.year, title: p.title }));
        return route.fulfill({ json: { results } });
      }
      if (action === "movie") {
        const p = posters[Number(url.searchParams.get("id")) - 1];
        return route.fulfill({ json: { movie: { title: p.title, poster: `https://image.tmdb.org/t/p/w342/${p.file}.jpg`, ...details[p.title] } } });
      }
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await context.route("http://localhost:8000/__ill/**", (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.replace("/__ill/", ""));
    // Drawings live in ill/; the logo and app icon come from the site's own img/ folder.
    const own = path.join(here, "ill", name);
    return route.fulfill({ path: fs.existsSync(own) ? own : path.join(here, "..", "..", "img", name) });
  });
  // GIF search in the video shows our own cartoon GIFs, not whatever is trending that day.
  const gifUrl = (n) => `https://static.klipy.com/tutorial/${n}.gif`;
  await context.route("https://api.klipy.com/**", (route) => route.fulfill({ headers: cors, json: { data: { has_next: false, data: ["popcorn", "laugh", "wow", "clap"].map((n) => ({
    slug: n, title: n, file: { sm: { gif: { url: gifUrl(n), width: 320, height: 240 } }, md: { gif: { url: gifUrl(n), width: 320, height: 240 } } } })) } } }));
  await context.route("https://static.klipy.com/tutorial/**", (route) => route.fulfill({ headers: cors, path: path.join(here, "gifs", path.basename(new URL(route.request().url()).pathname)) }));
  const page = await context.newPage();
  return { browser, context, page };
}

// Gold tap ripple, drawn in the page so it ends up in the recording.
export const TAP_CSS = `
.vid-tap{position:fixed;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;pointer-events:none;z-index:2147483647;
 border:3px solid #f5c84c;background:rgba(245,200,76,.35);box-shadow:0 0 18px rgba(245,200,76,.8);animation:vidtap .7s ease-out forwards}
@keyframes vidtap{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.5);opacity:0}}
.vid-hand{position:fixed;width:44px;height:44px;margin:-6px 0 0 -14px;pointer-events:none;z-index:2147483647;font-size:40px;transition:left .45s ease,top .45s ease;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.practice-bar{display:none!important}
`;

export async function prep(page) {
  await page.addStyleTag({ content: TAP_CSS });
}

export async function tapAt(page, x, y) {
  await page.evaluate(([x, y]) => {
    const d = document.createElement("div");
    d.className = "vid-tap"; d.style.left = x + "px"; d.style.top = y + "px";
    document.body.append(d); setTimeout(() => d.remove(), 800);
  }, [x, y]);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

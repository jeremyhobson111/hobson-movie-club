// Small building blocks shared by the club screens.
import { h } from "../../dom.js";
import { deviceKind, openIosApp, plexTargets } from "../plex-link.js";
import { sayWhen, sayLeft } from "../time.js";

// Line icons, drawn here so the app needs no icon library.
const ICONS = {
  week: "M4 5h16v14H4z M8 5v14 M16 5v14 M4 9.5h4 M4 14.5h4 M16 9.5h4 M16 14.5h4",
  movies: "M4 8h16v12H4z M4 8l15-4 M9 8l3-3.2 M14.5 8l3-4",
  standings: "M8 4h8v6a4 4 0 0 1-8 0z M8 6H4v1a4 4 0 0 0 4 4 M16 6h4v1a4 4 0 0 1-4 4 M12 14v4 M8 20h8",
  stats: "M5 20v-7 M12 20V5 M19 20v-11 M3 20h18",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .8-1 1.7 M12 16.8v.2",
  alerts: "M6 17V11a6 6 0 0 1 12 0v6l2 1H4z M10 21h4",
};
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

export const p = (textContent, className = "") => h("p", { textContent, className });

// Web addresses in reviews and replies become tappable links. Only http(s) addresses count, so a "javascript:"
// trick can't sneak in, and punctuation right after an address ("see https://x.com.") stays out of the link.
export function linkParts(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    const url = m[0].replace(/[.,!?;:'")\]]+$/, "");
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ url });
    last = m.index + url.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
// What someone typed: line breaks are kept (.said) and web addresses are tappable.
export const linkedText = (text, className = "said") => h("p", { className },
  linkParts(text).map((x) => (typeof x === "string" ? x : h("a", { className: "said-link", href: x.url, target: "_blank", rel: "noopener noreferrer", textContent: x.url }))));
export const h2 = (textContent) => h("h2", { textContent, tabIndex: -1 });
export const h3 = (textContent) => h("h3", { textContent });
export const section = (...kids) => h("section", { className: "card" }, ...kids);

// The one-line story saved with each movie is cut at 160 letters, sometimes mid-word: end it on a whole word with "…".
export function storyLine(film, info) {
  const s = film.story || info?.overview || "";
  if (s.length < 150 || /[.!?"'”’)…]$/.test(s)) return s || null;
  return `${s.slice(0, s.lastIndexOf(" ")).replace(/[,;:\s]+$/, "")}…`;
}

export function button(label, onclick, className = "") {
  return h("button", { type: "button", className, textContent: label, onclick });
}
// A link that looks like a button. `route` is a screen in the app, such as "movie/2026-11-30".
export const go = (label, route, className = "btn") => h("a", { className, href: `#/${route}`, textContent: label });
export const outside = (label, href, className = "btn ghost") => h("a", { className, href, target: "_blank", rel: "noopener", textContent: label });
export function plexButton(movieUrl, title) {
  const to = plexTargets(movieUrl, title);
  const kind = deviceKind(navigator.userAgent, navigator.maxTouchPoints);
  if (kind === "other") return outside("Open Plex", to.web);
  if (kind === "android") return h("a", { className: "btn ghost", href: to.android, textContent: "Open Plex" });
  return h("a", { className: "btn ghost", href: to.web, textContent: "Open Plex", onclick: (e) => { e.preventDefault(); openIosApp(window, to); } });
}
// The Golden Ticket, the same everywhere. With no `name` the big words are "Golden Ticket" itself.
export function goldenTicket({ name = null, className = "" } = {}) {
  return h("div", { className: `golden ${name === null ? "titled" : ""} ${className}` }, h("div", { className: "golden-frame" },
    h("small", { textContent: name === null ? "Hobson Movie Club" : "Golden Ticket" }),
    h("b", { textContent: name ?? "Golden Ticket" }),
    h("span", { textContent: "★ Good for any movie you like ★" })));
}
// A badge as a medal: gold, silver or bronze once earned, a dim outline until then.
export function medal(b, className = "") {
  return h("span", { className: `medal ${b.got ? b.tier ?? "gold" : "locked"} ${b.step ? "step" : ""} ${className}`, ariaHidden: "true" }, h("span", { textContent: b.icon }));
}
// Two columns on a wide screen. On a phone the wrappers disappear and everything stacks in this order.
export function split(left, right) {
  return h("div", { className: "split" }, h("div", {}, ...left.flat().filter(Boolean)), h("div", {}, ...right.flat().filter(Boolean)));
}
export const back = (label, route) => go(`‹ ${label}`, route, "back");

export const when = (v, ms) => sayWhen(ms, v.timeZone);
export const left = (v, ms) => sayLeft(ms, v.now);
export const dateOf = (v, ms) => new Intl.DateTimeFormat("en-US", { timeZone: v.timeZone, month: "short", day: "numeric" }).format(ms);
// When something happened: the date too, once "Monday" could mean more than one Monday.
export const happened = (v, ms) => (v.now - ms > 6 * 24 * 3600e3 ? `${dateOf(v, ms)}, ` : "") + when(v, ms);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const isMe = (v, id) => id === v.me.id;
export const nameOf = (v, id) => (isMe(v, id) ? "You" : v.members[id]?.name ?? "Someone");
export const withCrown = (v, id) => `${nameOf(v, id)}${v.members[id]?.crown ? " 👑" : ""}`;

export function avatar(v, id) {
  const name = v.members[id]?.name ?? "?";
  const photo = v.avatars?.[id];
  if (photo) return h("img", { className: "avatar photo", src: photo, alt: "" });
  const hue = [...name].reduce((sum, c) => sum + c.charCodeAt(0) * 37, 0) % 360;
  return h("span", { className: "avatar", style: `--hue:${hue}`, ariaHidden: "true", textContent: name[0].toUpperCase() });
}

export const hours = (min) => (min ? `${Math.floor(min / 60)}h ${min % 60}m` : null);
export const metaLine = (f) => [f.year, hours(f.runtime), f.certification].filter(Boolean).join("  ·  ");

// The real poster when we have one; otherwise a title card, so a missing picture never leaves a hole.
export function poster(film, className = "") {
  const hue = [...film.title].reduce((sum, c) => sum + c.charCodeAt(0) * 13, 0) % 360;
  const card = () => h("div", { className: `poster title-card ${className}`, style: `--hue:${hue}`, role: "img", ariaLabel: `${film.title} poster` },
    // Too small for a title (which is always written beside it), so show its first letter.
    h("span", { textContent: /small|tiny/.test(className) ? film.title.replace(/^(The|A) /, "")[0] : film.title }), h("small", { textContent: film.year ?? "" }));
  if (!film.poster) return card();
  const img = h("img", { className: `poster ${className}`, src: film.poster, alt: `${film.title} poster` });
  img.onerror = () => img.replaceWith(card());
  return img;
}

// The rating as its own lettering. The picture is a stencil, so it takes the colour of the text around it.
const MARKS = { G: "g", PG: "pg", "PG-13": "pg-13", R: "r", "NC-17": "nc-17", NR: "nr" };
export function metaRow(film, className = "muted") {
  const file = MARKS[film.certification];
  const mark = file ? h("span", { className: `rating r-${file}`, role: "img", ariaLabel: `Rated ${film.certification}`,
    style: `-webkit-mask-image:url("img/rating/${file}.png");mask-image:url("img/rating/${file}.png")` }) : film.certification;
  const start = [film.year, hours(film.runtime)].filter(Boolean).join("  ·  ");
  return h("p", { className: `meta ${className}` }, start, start && mark ? "  ·  " : "", mark ?? "");
}

// One small line of scores. Rotten Tomatoes: 60% and up is fresh / a full popcorn bucket. The family's once it's out.
export function scores(film, family = null) {
  const one = (value, good, bad, label) => (value == null ? null : h("span", { className: "score" },
    h("img", { src: `img/${value >= 60 ? good : bad}.png`, alt: "", width: 18, height: 18 }),
    h("b", { textContent: `${value}%` }), h("small", { textContent: label })));
  const all = [one(film.critic, "rt-fresh", "rt-rotten", "critics"), one(film.audience, "rt-popcorn", "rt-popcorn-spilled", "audience"),
    family?.count ? h("span", { className: "score" }, h("b", { textContent: `★ ${family.average.toFixed(1)}` }), h("small", { textContent: "family" })) : null];
  return all.some(Boolean) ? h("p", { className: "scores" }, all) : null;
}

// The trailer, played inside the site. The "nocookie" player doesn't track people until they press play.
export function trailerPlayer(url) {
  const id = new URL(url).searchParams.get("v");
  return h("iframe", { className: "trailer", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0`,
    title: "Trailer", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin" });
}
// A small "▶ Trailer" button. onPlay(on) is told when it's switched on or off; it reads "Close" while playing.
export function trailerButton(onPlay) {
  const word = h("span", { textContent: "Trailer" });
  const mark = h("span", { className: "play-mark", ariaHidden: "true", textContent: "▶" });
  const b = h("button", { type: "button", className: "cb-play" }, mark, word);
  let on = false;
  b.onclick = () => { on = !on; mark.textContent = on ? "✕" : "▶"; word.textContent = on ? "Close" : "Trailer"; onPlay(on); };
  return b;
}

// IMDb: a movie's page by its id; an actor's page by id, or a name search until we know it.
export const imdbUrl = (id, name = "") => (id ? `https://www.imdb.com/${id.startsWith("nm") ? "name" : "title"}/${id}/`
  : `https://www.imdb.com/find/?q=${encodeURIComponent(name)}&s=nm`);
// IMDb's own logo (img/imdb.svg, from Wikimedia Commons) as the button.
export const imdbPill = (id) => (id ? h("a", { className: "imdb-pill", href: imdbUrl(id), target: "_blank", rel: "noopener", ariaLabel: "This movie on IMDb" },
  h("img", { src: "img/imdb.svg", alt: "", width: 64, height: 32 })) : null);

// Plex as one small button: "Watch on Plex" when it's there, a greyed one that explains when it isn't (yet).
export function plexPill(round, url) {
  if (round.plex?.status === "available") return Object.assign(plexButton(url, round.film.title), { className: "cb-plex", textContent: "Watch on Plex ›" });
  const why = (PLEX[round.plex?.status] ?? PLEX.requested)[1];
  return h("button", { type: "button", className: "cb-plex off", ariaDisabled: "true", textContent: "Not on Plex yet", onclick: () => toast("Not on Plex yet", why) });
}

// Who picked the movie, and what type of movie they chose, together.
export function pickedBy(v, r) {
  const mine = r.pickerId === v.me.id;
  const words = r.pickedBy === "app" ? "The app picked for" : r.pickedBy === "ticket" ? "🎫 Golden Ticket pick by" : "Picked by";
  return h("div", { className: "cb-by" }, avatar(v, r.pickerId),
    h("span", {}, h("small", { textContent: words }), h("b", { textContent: mine ? "You" : v.members[r.pickerId]?.name ?? "Someone" })), catChip(r.category));
}

export const catChip = (c) => (c ? h("span", { className: "chip", textContent: `${c.icon} ${c.label}` }) : null);
// Whole numbers read "3 stars", halves "3½ stars".
export const sayStars = (n) => `${Math.floor(n) || ""}${n % 1 ? "½" : ""} ${n <= 1 ? "star" : "stars"}`;
// A star is full, half (gold on its left side only) or empty.
export const starKind = (value, i) => (value >= i + 1 ? "full" : value >= i + 0.5 ? "half" : "empty");
export const starText = (n) => h("span", { className: "stars", role: "img", ariaLabel: sayStars(n) },
  [0, 1, 2, 3, 4].map((i) => h("span", { className: `s-${starKind(n, i)}`, textContent: starKind(n, i) === "empty" ? "☆" : "★" })));

export const PLEX = {
  checking: ["⏳", "Checking Plex…"],
  requested: ["⏳", "Not on Plex yet. It’s been requested, and you’ll get a message when it’s ready."],
  processing: ["⏳", "It’s downloading to Plex now. You’ll get a message when it’s ready."],
  failed: ["⏳", "Not on Plex yet. We’ve let the admin know."],
  available: ["✅", "It’s on Plex, ready to watch."],
};
export function plexLine(round) {
  if (!round.plex) return null;
  const [mark, text] = PLEX[round.plex.status] ?? PLEX.requested;
  return h("p", { className: `plex ${round.plex.status === "available" ? "ready" : ""}`, textContent: `${mark} ${text}` });
}

// A pop-up with clear buttons. Resolves to the chosen value, or null if it was closed.
export function dialog({ title, body = [], buttons }) {
  return new Promise((resolve) => {
    const box = h("dialog", { className: "sheet", ariaLabel: title });
    const finish = (value) => { box.close(); box.remove(); resolve(value); };
    box.oncancel = (e) => { e.preventDefault(); finish(null); };
    box.append(h3(title), ...body, h("div", { className: "stack" }, buttons.map(([label, value, className]) => button(label, () => finish(value), className))));
    document.body.append(box);
    box.showModal();
  });
}

export function toast(title, body = "", route = null) {
  let box = document.getElementById("toasts");
  if (!box) { box = h("div", { id: "toasts", role: "status" }); document.body.append(box); }
  const note = h(route ? "a" : "div", { className: "toast", ...(route ? { href: `#/${route}` } : {}) },
    h("b", { textContent: title }), body ? h("span", { textContent: body }) : null);
  note.onclick = () => note.remove();
  box.append(note);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => note.remove(), 7000);
}

// Remembered on this device only (drafts, "already seen" animations). Fine to lose.
export const local = {
  get(key) { try { return JSON.parse(localStorage.getItem(`hmc-${key}`)); } catch { return null; } },
  set(key, value) { try { if (value === null) localStorage.removeItem(`hmc-${key}`); else localStorage.setItem(`hmc-${key}`, JSON.stringify(value)); } catch { /* not kept */ } },
};

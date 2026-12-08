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
export const h2 = (textContent) => h("h2", { textContent, tabIndex: -1 });
export const h3 = (textContent) => h("h3", { textContent });
export const section = (...kids) => h("section", { className: "card" }, ...kids);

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

// Rotten Tomatoes: 60% and up is fresh / a full popcorn bucket.
export function scores(film) {
  const one = (value, good, bad, label) => (value == null ? null : h("span", { className: "score" },
    h("img", { src: `img/${value >= 60 ? good : bad}.png`, alt: "", width: 22, height: 22 }),
    h("b", { textContent: `${value}%` }), h("small", { textContent: label })));
  return h("div", { className: "scores" },
    one(film.critic, "rt-fresh", "rt-rotten", "critics"), one(film.audience, "rt-popcorn", "rt-popcorn-spilled", "audience"));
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

// Draws screens with a pretend page, to catch crashes that only show up in one situation.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { makePractice } from "../js/club/practice.js";
import { home } from "../js/club/ui/week.js";
import { movie } from "../js/club/ui/movie.js";
import { admin } from "../js/club/ui/admin.js";
import { help } from "../js/club/ui/help.js";
import { movieTicket } from "../js/club/ui/fx.js";
import { storyLine, imdbUrl, linkParts } from "../js/club/ui/parts.js";
import { pick } from "../js/club/ui/pick.js";

const el = () => ({ kids: [], style: {}, dataset: {}, classList: { add() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, append(...k) { this.kids.push(...k); }, appendChild(k) { this.kids.push(k); } });
globalThis.document = { createElement: el, createElementNS: el, createTextNode: el };
// A real browser has a global called "app" (the page's <main id="app">), which hides a missing argument.
globalThis.app = el();

let seed;
function seeded(n) { seed = n; return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
const find = (node, text) => [node].flat(9).some((n) => n && (n.textContent === text || (n.kids && find(n.kids, text))));

test("home and movie pages draw when the movie being watched is on Plex", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  Object.assign(r, { stage: "watching", plex: { status: "available" }, mine: null });
  v.rounds = [r];
  v.todos = [];
  const app = { v, info: Object.assign(() => null, { plex: () => null }) };
  assert.ok(find(home(app), "Watch on Plex ›"));
  assert.ok(find(movie(app, r.id), "Watch on Plex ›"));
});

test("movie page draws once the trailer and cast have loaded", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  const loaded = { overview: "About it", cast: [{ name: "Someone" }], trailerUrl: "https://example.com/t" };
  const app = { v, info: Object.assign(() => loaded, { plex: () => "https://example.com/p" }) };
  const page = movie(app, r.id);
  assert.ok(find(page, "Trailer"));
  assert.ok(find(page, "Someone"));
});

// A real page prints a null handed to append() as the word "null", so screens must never hand one over.
test("movie screens add nothing empty before the movie details load", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  const app = { v, info: Object.assign(() => null, { plex: () => null }) };
  const holes = (node) => [node].flat().some((n) => n?.kids && (n.kids.includes(null) || n.kids.includes(undefined) || holes(n.kids)));
  assert.equal(holes(movie(app, r.id).filter(Boolean)), false);
});

// A name used but never imported only fails when that line runs, so check every screen file for it.
test("a story cut off mid-word ends on a whole word with an ellipsis", () => {
  const cut = "On 15 January 2009, the world witnessed the 'Miracle on the Hudson' when Captain 'Sully' Sullenberger glided his disabled plane onto the Hudson River, saving th";
  assert.equal(storyLine({ story: cut }), "On 15 January 2009, the world witnessed the 'Miracle on the Hudson' when Captain 'Sully' Sullenberger glided his disabled plane onto the Hudson River, saving…");
  assert.equal(storyLine({ story: "A short one." }), "A short one.");
  assert.equal(storyLine({}, { overview: "From the details." }), "From the details.");
  assert.equal(storyLine({}), null);
});

test("screen files import every shared helper they use", () => {
  const parts = readFileSync("js/club/ui/parts.js", "utf8");
  const shared = [...parts.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  for (const file of readdirSync("js/club/ui").filter((f) => f !== "parts.js").map((f) => `js/club/ui/${f}`).concat("js/club/app.js")) {
    const code = readFileSync(file, "utf8").replace(/\/\/.*$/gm, "");
    for (const name of shared) {
      const called = new RegExp(String.raw`(?<![.\w])${name}\(`).test(code);
      const known = new RegExp(String.raw`import[^;]*\b${name}\b|(?:const|let|function) ${name}\b`).test(code);
      assert.ok(!called || known, `${file} uses ${name} without importing it`);
    }
  }
});

test("the admin home and its message and thread pages draw", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const app = { v, client: { practice: true } };
  assert.ok(find(admin(app), "Notifications"));
  assert.ok(find(admin(app, "messages"), "Messages"));
  assert.ok(find(admin(app, v.admin.threads[0].id), v.members[v.admin.threads[0].id].name));
});

test("help offers members a message to the admin, and the admin their inbox", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  assert.ok(find(help({ v }), "Read members’ messages"));
  assert.ok(find(help({ v: { ...v, admin: null } }), "Message the admin"));
});

test("This Week reminds you to set three favorites, only until you have", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const app = { v, info: Object.assign(() => null, { plex: () => null }) };
  const shows = (favorites) => find(home({ ...app, v: { ...v, me: { ...v.me, favorites } } }), "Add your top 3 favorite movies");
  assert.equal(shows([]), true);
  assert.equal(shows(v.me.favorites.slice(0, 2)), true);
  assert.equal(shows(v.me.favorites.slice(0, 3)), false);
  assert.equal(v.me.favorites.length, 3);
});

test("This Week lists people who have rated first", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  const people = Object.values(v.members).filter((m) => m.active);
  v.rounds = [{ ...r, stage: "watching", ratedIds: [people.at(-1).id] }];
  const grid = [home({ v, info: Object.assign(() => null, { plex: () => null }) })].flat(9);
  const list = (function dig(nodes) { for (const n of nodes) { if (n?.className === "people") return n; const f = n?.kids && dig(n.kids); if (f) return f; } })(grid);
  assert.equal(list.kids[0].className, "yes");
  assert.equal(list.kids.filter((k) => k.className === "yes").length, 1);
});

test("This Week finishes with this week's movie before showing last week's", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const [r] = v.rounds.filter((x) => x.film);
  const app = { v: { ...v, rounds: [{ ...r, stage: "watching" }, { ...r, id: "last", stage: "done", winners: [] }] }, info: Object.assign(() => null, { plex: () => null }) };
  const titles = (function all(nodes, out = []) { for (const n of [nodes].flat(9)) if (n) { if (n.textContent) out.push(n.textContent); if (n.kids) all(n.kids, out); } return out; })(home(app));
  const at = (start) => titles.findIndex((t) => String(t).startsWith(start));
  assert.ok(at("Who’s rated it") >= 0);
  assert.ok(at("Who’s rated it") < at("How this movie’s week goes"));
  assert.ok(at("How this movie’s week goes") < at("Last week"));
});

test("all caught up still offers a late review of last week's movie", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const [r] = v.rounds.filter((x) => x.film);
  const last = { ...r, id: "last", stage: "done", winners: [], mine: null, lateNow: true, canRate: true };
  const app = { v: { ...v, todos: [], rounds: [{ ...r, stage: "watching" }, last] }, info: Object.assign(() => null, { plex: () => null }) };
  assert.ok(find(home(app), `Add a late review of ${r.film.title}`));
  app.v.rounds[1] = { ...last, mine: { stars: 4 } };
  assert.equal(find(home(app), `Add a late review of ${r.film.title}`), false);
});

test("choosing from five shows one movie open and the rest as rows to tap", () => {
  globalThis.localStorage = { getItem: () => "true", setItem() {}, removeItem() {} }; // the curtain has been seen
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const films = v.rounds.filter((x) => x.film).map((x) => x.film);
  const category = { icon: "🎬", label: "Comedy" };
  v.rounds = [{ id: "now", draw: { pairs: [], choices: [], swapped: false, offers: films.slice(0, 5).map((film) => ({ film, category })) }, times: {} }];
  const app = { v, info: Object.assign(() => ({ trailerUrl: "https://www.youtube.com/watch?v=x" }), { plex: () => null }), render() {} };
  const page = pick(app);
  const all = (nodes, out = []) => { for (const n of [nodes].flat(9)) if (n) { out.push(n); if (n.kids) all(n.kids, out); } return out; };
  assert.equal(all(page).filter((n) => n.className === "offer pk-open").length, 1);
  assert.equal(all(page).filter((n) => n.className === "pk-row").length, films.slice(0, 5).length - 1);
  for (const label of ["Pick this one", "Swap this one", "▶ Trailer"]) assert.ok(find(page, label), label);
  delete globalThis.localStorage;
});

test("the movie page links the movie and each actor to IMDb", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  const loaded = { imdbId: "tt0109830", cast: [{ name: "Tom Hanks", imdbId: "nm0000158" }, { name: "Robin Wright" }] };
  const page = movie({ v, info: Object.assign(() => loaded, { plex: () => null }) }, r.id);
  const hrefs = (function all(nodes, out = []) { for (const n of [nodes].flat(9)) if (n) { if (n.href) out.push(n.href); if (n.kids) all(n.kids, out); } return out; })(page);
  assert.ok(hrefs.includes("https://www.imdb.com/title/tt0109830/"));
  assert.ok(hrefs.includes("https://www.imdb.com/name/nm0000158/"));
  assert.ok(hrefs.includes(imdbUrl(null, "Robin Wright")));
  assert.equal(imdbUrl(null, "Robin Wright"), "https://www.imdb.com/find/?q=Robin%20Wright&s=nm");
});

test("the Now Showing ticket shows only the scores, Plex and trailer it has", () => {
  const film = { title: "A Film", year: 2000, critic: 91, audience: null };
  const bare = movieTicket({ title: "A Film" });
  assert.equal(find(bare, "critics"), false);
  assert.equal(find(bare, "Trailer"), false);
  assert.equal(find(bare, "Not on Plex yet"), false);
  const some = movieTicket(film, { trailerUrl: "https://www.youtube.com/watch?v=x", round: { film, plex: { status: "requested" } } });
  assert.equal(find(some, "91%"), true);
  assert.equal(find(some, "audience"), false);
  assert.equal(find(some, "Trailer"), true);
  assert.equal(find(some, "Not on Plex yet"), true);
});

test("web addresses in reviews become links, and only real web addresses", () => {
  assert.deepEqual(linkParts("Loved it. Trailer: https://youtu.be/abc?t=5. Wow"), ["Loved it. Trailer: ", { url: "https://youtu.be/abc?t=5" }, ". Wow"]);
  assert.deepEqual(linkParts("(see http://x.com/a)"), ["(see ", { url: "http://x.com/a" }, ")"]);
  assert.deepEqual(linkParts("javascript:alert(1) and www.x.com"), ["javascript:alert(1) and www.x.com"]);
  assert.deepEqual(linkParts("https://a.com https://b.com"), [{ url: "https://a.com" }, " ", { url: "https://b.com" }]);
  assert.deepEqual(linkParts(""), []);
});

test("a review with a web address shows it as a link on the movie page", () => {
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.film);
  Object.assign(r, { stage: "watching", mine: { stars: 4, text: "Watch https://example.com/clip now" } });
  const app = { v, info: Object.assign(() => null, { plex: () => null }) };
  const link = (node) => [node].flat(9).find((n) => n?.href === "https://example.com/clip" || (n?.kids && link(n.kids)));
  assert.ok(link(movie(app, r.id)));
});

test("line breaks are kept in your own rating and in the public reviews", () => {
  const css = readFileSync(new URL("../css/club.css", import.meta.url), "utf8");
  assert.match(css, /^\.said \{[^}]*white-space: pre-line/m);
  const text = "First line\n\nSecond line";
  const v = makePractice({ rng: seeded(5), today: Date.parse("2026-12-02T20:00:00Z") }).view();
  const r = v.rounds.find((x) => x.stage === "done" && x.posts?.length);
  Object.assign(r, { mine: { stars: 4, text }, posts: [{ ...r.posts[0], text }] });
  const app = { v, info: Object.assign(() => null, { plex: () => null }) };
  const said = (nodes) => [nodes].flat(9).flatMap((n) => (n?.kids ? [...(n.className === "said" && n.kids.includes(text) ? [n] : []), ...said(n.kids)] : []));
  assert.equal(said(movie(app, r.id)).length, 2);
});

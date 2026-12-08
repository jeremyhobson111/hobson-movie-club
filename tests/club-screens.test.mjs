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
import { storyLine } from "../js/club/ui/parts.js";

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

// Draws screens with a pretend page, to catch crashes that only show up in one situation.
import test from "node:test";
import assert from "node:assert/strict";
import { makePractice } from "../js/club/practice.js";
import { home } from "../js/club/ui/week.js";
import { movie } from "../js/club/ui/movie.js";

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
  assert.ok(find(home(app), "Open Plex"));
  assert.ok(find(movie(app, r.id), "Open Plex"));
});

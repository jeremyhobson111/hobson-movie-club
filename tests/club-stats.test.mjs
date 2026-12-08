// Wrapped, taste twins and badges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTINGS } from "../js/club/settings.js";
import { wraps, tasteTwins, badges } from "../js/club/stats.js";

const rating = (stars, at, guess = null) => ({ stars, guess, text: "x", gif: null, at, late: false, entry: String(at) });
const round = (n, ratings, votes = {}, done = { scores: 1, reveal: 1 }) => ({ id: `2026-01-0${n}`, season: 1, pickerId: n % 2 ? "a" : "b", filmId: `f${n}`, done, ratings, votes, replies: {} });
const state = {
  members: Object.fromEntries(["a", "b", "c"].map((id) => [id, { id, name: id, active: true }])),
  rounds: [
    round(1, { a: rating(5, 1), b: rating(5, 2), c: rating(1, 3) }, { c: "a" }),
    round(2, { a: rating(2, 1), b: rating(2, 2), c: rating(4, 3) }),
    round(3, { a: rating(4, 1), b: rating(4.5, 2), c: rating(2, 3) }),
    round(4, { a: rating(1, 1), c: rating(5, 2) }, {}, {}), // not scored yet: only badges that needn't wait count it
  ],
};
const ctx = { s: { ...SETTINGS, wrappedMinMovies: 1 }, year: 2027, films: { f1: { title: "One" }, f2: { title: "Two" }, f3: { title: "Three" } } };

test("a season's Wrapped appears only when the season is over, from revealed weeks only", () => {
  const open = { ...state, seasons: [{ number: 1, result: null }] };
  assert.deepEqual(wraps(open, "a", { ...ctx, year: 2026 }), []);
  const done = { ...state, seasons: [{ number: 1, result: { at: 5, crowned: ["a"] } }] };
  const [w] = wraps(done, "a", { ...ctx, year: 2026 });
  assert.deepEqual([w.key, w.best.title, w.worst.title, w.divisive.title, w.movies], ["season-1", "One", "Two", "One", 3]);
  assert.equal(w.harshest.id, "c");
  assert.deepEqual(w.reviewer.ids, ["a"]);
  assert.deepEqual([w.mine.rated, w.mine.favorite.title, w.mine.twin.id], [3, "One", "b"]);
});

test("a year with too few movies gets no Wrapped (a part-year start)", () => {
  const few = { ...state, seasons: [], rounds: state.rounds.slice(0, 3) };
  assert.equal(wraps(few, "a", { ...ctx, s: SETTINGS }).length, 0);
});

test("a year's Wrapped waits until the year is over AND its last week is revealed", () => {
  const base = { ...state, seasons: [] };
  assert.deepEqual(wraps(base, "a", ctx), []); // round 4 isn't revealed yet
  const all = { ...base, rounds: base.rounds.slice(0, 3) };
  assert.deepEqual(wraps(all, "a", { ...ctx, year: 2026 }), []); // still that year
  assert.equal(wraps(all, "a", ctx)[0].key, "year-2026");
});

test("taste twins: closest and furthest, on at least three shared movies", () => {
  const t = tasteTwins(state, "a");
  assert.deepEqual([t.twin.id, t.opposite.id, t.twin.shared], ["b", "c", 3]);
  assert.equal(tasteTwins({ ...state, rounds: state.rounds.slice(0, 2) }, "a").twin, null);
});

test("badges count streaks, being first and wins", () => {
  const got = Object.fromEntries(badges(state, "a", SETTINGS).map((b) => [b.label, b]));
  assert.equal(got["Opening night"].got, true);
  assert.equal(got["On a roll"].have, 4); // includes the open week "a" has rated
  assert.equal(got["Early bird"].got, true);
  assert.equal(got["Crowd favorite"].got, true);
});

test("badges that needn't wait count as soon as they happen", () => {
  const open = (ratings) => ({ ...round(4, ratings, {}, {}), replies: { e: Array.from({ length: 10 }, (_, i) => ({ id: String(i), by: "a", text: "hi", at: i })) } });
  const of = (rounds) => Object.fromEntries(badges({ ...state, rounds }, "a", SETTINGS).map((b) => [b.label, b]));

  const now = of([open({ a: rating(4, 1, 4) })]);
  assert.equal(now["Opening night"].got, true);
  assert.equal(now["On a roll"].have, 1);
  assert.equal(now["Early bird"].have, 1);
  assert.equal(now["Chatterbox"].got, true);
  assert.equal(now["Mind reader"].have, 0); // needs the group score

  // A week you haven't rated yet doesn't end your run while it's still open.
  assert.equal(of([...state.rounds.slice(0, 3), open({ c: rating(5, 2) })])["On a roll"].have, 3);
  // Changing your rating later doesn't cost you "first to rate".
  assert.equal(of([open({ a: { ...rating(4, 9), firstAt: 1 }, c: rating(5, 2) })])["Early bird"].have, 1);
});

test("the eight newer badges", () => {
  const films = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`f${i}`, { runtime: i === 0 ? 170 : 100, year: 1950 + i * 10, genres: [`g${i % 8}`] }]));
  const week = (i, extra = {}) => ({ id: `w${i}`, filmId: `f${i}`, pickerId: "b", done: { scores: 1, reveal: 1 }, ratings: { a: rating(4.5, 1), b: rating(4, 2) }, votes: {}, replies: {}, ...extra });
  const rounds = Array.from({ length: 10 }, (_, i) => week(i));
  rounds[1] = week(1, { pickerId: "a", pickedBy: "ticket" });
  const seasons = [{ number: 1, result: { raffleWinner: "a", crowned: ["a"] } }, { number: 2, result: null }];
  const of = (st, uid = "a") => Object.fromEntries(badges(st, uid, SETTINGS, films).map((b) => [b.label, b]));

  const got = of({ ...state, rounds, seasons });
  for (const label of ["Marathoner", "Time traveler", "Genre explorer", "Century club", "Crowd pleaser", "Golden touch", "Lucky ducky", "Royalty"]) {
    assert.equal(got[label].got, true, label);
  }
  assert.deepEqual([got["Century club"].tier, got["Century club"].need], ["bronze", 25]);

  const many = (n) => of({ ...state, rounds: Array.from({ length: n }, (_, i) => week(i % 12)), seasons: [] })["Century club"];
  assert.deepEqual([25, 50, 100].map((n) => many(n).tier), ["silver", "gold", "diamond"]);

  const none = of({ ...state, rounds, seasons }, "c");
  assert.equal(Object.values(none).filter((b) => b.got).length, 0);
  // A pick the app made for you doesn't count as pleasing anyone.
  assert.equal(of({ ...state, rounds: [week(1, { pickerId: "a", pickedBy: "app" })], seasons: [] })["Crowd pleaser"].got, false);
});

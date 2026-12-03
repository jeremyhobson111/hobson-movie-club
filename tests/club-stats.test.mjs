// Recap, taste twins, badges and awards.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTINGS } from "../js/club/settings.js";
import { recap, tasteTwins, badges, awards } from "../js/club/stats.js";

const rating = (stars, at, guess = null) => ({ stars, guess, text: "x", gif: null, at, late: false, entry: String(at) });
const round = (n, ratings, votes = {}, done = { scores: 1, reveal: 1 }) => ({ id: `2026-01-0${n}`, season: 1, pickerId: n % 2 ? "a" : "b", filmId: `f${n}`, done, ratings, votes, replies: {} });
const state = {
  members: Object.fromEntries(["a", "b", "c"].map((id) => [id, { id, name: id, active: true }])),
  rounds: [
    round(1, { a: rating(5, 1), b: rating(5, 2), c: rating(1, 3) }, { c: "a" }),
    round(2, { a: rating(2, 1), b: rating(2, 2), c: rating(4, 3) }),
    round(3, { a: rating(4, 1), b: rating(4.5, 2), c: rating(2, 3) }),
    round(4, { a: rating(1, 1), c: rating(5, 2) }, {}, {}), // not scored yet: must never count
  ],
};
const ctx = { s: SETTINGS, year: 2027, films: { f1: { title: "One" }, f2: { title: "Two" }, f3: { title: "Three" } } };

test("recap names the best, worst and toughest, from revealed weeks only", () => {
  const r = recap(state, 1, ctx);
  assert.deepEqual([r.best.title, r.worst.title, r.divisive.title], ["One", "Two", "One"]);
  assert.equal(r.harshest.id, "c");
  assert.deepEqual(r.reviewer.ids, ["a"]);
  assert.equal(recap(state, 9, ctx), null);
});

test("taste twins: closest and furthest, on at least three shared movies", () => {
  const t = tasteTwins(state, "a");
  assert.deepEqual([t.twin.id, t.opposite.id, t.twin.shared], ["b", "c", 3]);
  assert.equal(tasteTwins({ ...state, rounds: state.rounds.slice(0, 2) }, "a").twin, null);
});

test("badges count streaks, being first and wins", () => {
  const got = Object.fromEntries(badges(state, "a", SETTINGS).map((b) => [b.label, b]));
  assert.equal(got["Opening night"].got, true);
  assert.equal(got["On a roll"].have, 3);
  assert.equal(got["Early bird"].got, true);
  assert.equal(got["Crowd favorite"].got, true);
});

test("year awards: final once the year is over", () => {
  const [y] = awards(state, ctx);
  assert.deepEqual([y.year, y.final, y.best.title, y.razzie.title], [2026, true, "One", "Two"]);
});

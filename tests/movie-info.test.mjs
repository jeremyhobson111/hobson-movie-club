// Cast and trailer lookups for club movies. Run: node --test tests/movie-info.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { makeInfo } from "../js/club/movie-info.js";

const fakeCall = (log) => async (session, name, { params }) => {
  log.push(params);
  return { session, data: params.action === "search" ? { results: [{ id: 7, year: "2026" }] } : { movie: { poster: "p.jpg", trailers: ["t"] } } };
};

test("a real club movie goes straight to its TMDB id (no title search)", async () => {
  const log = [];
  let ready = 0;
  const info = makeInfo({ session: {}, onReady: () => ready++, call: fakeCall(log) });
  const film = { id: "9", tmdbId: 9, title: "X", year: 2026, poster: "own.jpg" };
  assert.equal(info(film), null);
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(log, [{ action: "movie", id: "9" }]);
  assert.equal(info(film).trailers[0], "t");
  assert.equal(film.poster, "own.jpg", "its own poster is kept");
  assert.equal(ready, 1);
});

test("a practice movie is still found by title and year", async () => {
  const log = [];
  const info = makeInfo({ session: {}, onReady: () => {}, call: fakeCall(log) });
  const film = { id: "a", title: "Y", year: 2026 };
  info(film);
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(log.map((p) => p.action), ["search", "movie"]);
  assert.equal(film.poster, "p.jpg");
});

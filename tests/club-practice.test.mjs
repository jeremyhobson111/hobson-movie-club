// Practice mode: it starts in a useful place, every control works, and a failed action changes nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePractice, OWNER } from "../js/club/practice.js";

const today = Date.parse("2026-12-02T20:00:00Z");
function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
function memory(limit = Infinity) {
  const data = {};
  return { limit, getItem: (k) => data[k] ?? null, setItem(k, v) { if (v.length > this.limit) throw new Error("full"); data[k] = v; } };
}

test("practice opens on your turn, with last week's vote open and older weeks finished", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const v = makePractice({ rng: seeded(seed * 7919), today }).view();
    assert.equal(v.me.id, OWNER);
    assert.equal(v.rounds[0].pickerId, OWNER);
    assert.ok(v.rounds[0].draw);
    assert.equal(v.rounds[1].stage, "voting");
    assert.equal(v.rounds[2].stage, "done");
    assert.equal(v.todos[0].kind, "pick");
    assert.equal(v.admin.threads[0].unread, 1);
  }
});

test("it remembers where you were, and starting over works", async () => {
  const storage = memory();
  const p = makePractice({ storage, rng: seeded(5), today });
  await p.act("choose", { pair: 0, side: 1 });
  p.controls.viewAs("nora");
  const again = makePractice({ storage, rng: seeded(9), today });
  assert.equal(again.view().me.id, "nora");
  again.controls.viewAs(OWNER);
  assert.deepEqual(again.view().rounds[0].draw.choices, [1]);
  again.controls.reset();
  assert.deepEqual(again.view().rounds[0].draw.choices, []);
});

test("the pretend members never act for you, so missing your turn makes the app pick", () => {
  const p = makePractice({ rng: seeded(11), today });
  p.controls.next();
  const nudges = p.controls.next();
  const v = p.view();
  assert.equal(v.rounds[0].pickedBy, "app");
  assert.equal(v.rounds[0].mine, null);
  assert.ok(nudges.some((n) => n.kind === "picked"));
});

test("season end and your next turn can be reached, again and again, with no repeat movies", () => {
  const p = makePractice({ rng: seeded(21), today });
  for (let season = 1; season <= 3; season++) {
    p.controls.toSeasonEnd();
    const v = p.view();
    assert.equal(v.hallOfFame[0].number, season);
    const titles = v.rounds.map((r) => r.film?.id).filter(Boolean);
    assert.equal(new Set(titles).size, titles.length);
  }
  p.controls.toMyTurn();
  assert.ok(p.view().rounds[0].draw);
});

test("the old season stays visible after the new one starts, until Friday's raffle", () => {
  const p = makePractice({ rng: seeded(51), today });
  while (p.view().season.number === 1) p.controls.next();
  assert.equal(p.view().closing.number, 1);
  assert.equal(p.view().closing.standings.length, 13);
  while (!p.view().hallOfFame.length) p.controls.next();
  assert.equal(p.view().closing, null);
});

test("a Golden Ticket search lists which movies are used, and Plex alerts reach the admin", async () => {
  const p = makePractice({ rng: seeded(31), today });
  p.controls.giveTicket();
  p.controls.setPlex("never");
  const v = p.view();
  const [film] = (await p.searchFilms("the")).filter((f) => !v.usedFilmIds.includes(f.id));
  await p.act("useTicket", { filmId: film.id });
  assert.equal(p.view().rounds[0].film.id, film.id);
  p.controls.next(); p.controls.next(); // to Tuesday evening
  assert.ok(p.view().inbox.some((n) => n.kind === "plex_admin"));
});

test("a refused action, or a full browser, changes nothing", async () => {
  const storage = memory();
  const p = makePractice({ storage, rng: seeded(41), today });
  const before = JSON.stringify(p.view());
  await assert.rejects(p.act("pick", { index: 0 }));
  storage.limit = 10;
  await assert.rejects(p.act("choose", { pair: 0, side: 1 }), /full/);
  assert.equal(JSON.stringify(p.view()), before);
});

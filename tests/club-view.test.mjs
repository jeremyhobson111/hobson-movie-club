// What each person can see. The important part is what must NOT be there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTINGS } from "../js/club/settings.js";
import { moment } from "../js/club/time.js";
import { newClub, addMember, startClub, act, tick } from "../js/club/engine.js";
import { viewFor } from "../js/club/view.js";
import { FILMS } from "../js/club/sample-films.js";

const S = structuredClone(SETTINGS);
S.draw.minFilms = 4;
S.draw.minPersonFilms = 3;

function setup() {
  const state = newClub();
  const ids = ["ann", "bob", "cat", "dan"];
  for (const id of ids) addMember(state, { id, name: id.toUpperCase(), isAdmin: id === "ann" });
  let n = 0;
  const ctx = { s: S, films: FILMS, year: 2026, now: moment("2026-11-30", "09:00", S.timeZone), rng: () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647) };
  n = 4242;
  startClub(state, ctx);
  const r = state.rounds[0];
  return { state, ctx, ids, r, picker: r.pickerId, other: ids.find((id) => id !== r.pickerId) };
}
function pick({ state, ctx, r }) {
  for (let pair = 0; pair < 5; pair++) act(state, ctx, r.pickerId, "choose", { pair, side: 0 });
  act(state, ctx, r.pickerId, "revealMovies");
  act(state, ctx, r.pickerId, "pick", { index: 0 });
}

test("only the picker sees the draw, and not the movies until they're revealed", () => {
  const c = setup();
  const round = (id) => viewFor(c.state, id, c.ctx).rounds[0];
  assert.equal(round(c.other).draw, undefined);
  assert.equal(round(c.picker).draw.pairs.length, 5);
  assert.equal(round(c.picker).draw.offers, null);
  for (let pair = 0; pair < 5; pair++) act(c.state, c.ctx, c.picker, "choose", { pair, side: 0 });
  act(c.state, c.ctx, c.picker, "revealMovies");
  assert.equal(round(c.picker).draw.offers.length, 5);
  assert.equal(round(c.other).draw, undefined);
  act(c.state, c.ctx, c.picker, "pick", { index: 2 });
  assert.equal(round(c.other).passedOver.length, 4);
  assert.equal(round(c.other).categoriesLeftOut.length, 5);
});

test("before Sunday night nobody can see anyone else's rating", () => {
  const c = setup();
  pick(c);
  act(c.state, c.ctx, "bob", "rate", { roundId: c.r.id, stars: 2, guess: 3.7, text: "SECRET-BOB" });
  const seen = viewFor(c.state, "cat", c.ctx);
  assert.ok(!JSON.stringify(seen).includes("SECRET-BOB"));
  assert.deepEqual(seen.rounds[0].ratedIds, ["bob"]);
  assert.equal(seen.rounds[0].score, undefined);
  assert.equal(viewFor(c.state, "bob", c.ctx).rounds[0].mine.text, "SECRET-BOB");
});

test("while voting, reviews are visible but nothing connects them to their authors, even for the admin", () => {
  const c = setup();
  pick(c);
  for (const id of c.ids.slice(0, 3)) act(c.state, c.ctx, id, "rate", { roundId: c.r.id, stars: 3, text: `words ${id.length} ${id[0]}` });
  c.ctx.now = c.r.times.scores;
  tick(c.state, c.ctx);
  act(c.state, c.ctx, "bob", "vote", { roundId: c.r.id, entry: c.r.ratings.cat.entry });
  const round = viewFor(c.state, "ann", c.ctx).rounds.find((x) => x.id === c.r.id);
  assert.equal(round.stage, "voting");
  assert.equal(round.entries.length, 3);
  for (const e of round.entries) assert.deepEqual(Object.keys(e).sort(), ["entry", "gif", "mine", "reactions", "replies", "text"]);
  // Even when the author reacts to and replies on their own review, nothing points back to them.
  const catEntry = c.r.ratings.cat.entry;
  act(c.state, c.ctx, "cat", "react", { roundId: c.r.id, entry: catEntry, emoji: "❤️" });
  act(c.state, c.ctx, "cat", "reply", { roundId: c.r.id, entry: catEntry, text: "Thanks!" });
  act(c.state, c.ctx, "bob", "reply", { roundId: c.r.id, entry: catEntry, text: "Who is this?" });
  const seen = viewFor(c.state, "ann", c.ctx).rounds.find((x) => x.id === c.r.id).entries.find((e) => e.entry === catEntry);
  assert.ok(!JSON.stringify(seen).includes("cat"));
  assert.deepEqual(seen.replies.map((y) => y.by), [null, "bob"]);
  assert.equal(seen.reactions.find((e) => e.emoji === "❤️").count, 1);
  assert.deepEqual(round.entries.map((e) => e.entry), round.entries.map((e) => e.entry).sort());
  assert.equal(round.posts, undefined);
  assert.equal(round.winners, undefined);
  assert.equal(round.votesIn, 1);
  assert.equal(round.myVote, null);
  assert.ok(round.score.average);

  // A late review stays private to its author until the reveal.
  act(c.state, c.ctx, "dan", "rate", { roundId: c.r.id, stars: 5, text: "LATE-DAN" });
  assert.ok(!JSON.stringify(viewFor(c.state, "ann", c.ctx)).includes("LATE-DAN"));

  c.ctx.now = c.r.times.reveal;
  tick(c.state, c.ctx);
  const done = viewFor(c.state, "ann", c.ctx).rounds.find((r) => r.id === c.r.id);
  assert.deepEqual(done.winners, ["cat"]);
  assert.equal(done.posts[0].author, "cat");
  assert.ok(done.posts.find((p) => p.author === "dan").late);
});

test("messages are private, and only admins get the admin section", () => {
  const c = setup();
  act(c.state, c.ctx, "bob", "sendMessage", { text: "PRIVATE-NOTE" });
  assert.ok(!JSON.stringify(viewFor(c.state, "cat", c.ctx)).includes("PRIVATE-NOTE"));
  assert.equal(viewFor(c.state, "cat", c.ctx).admin, undefined);
  assert.equal(viewFor(c.state, "ann", c.ctx).admin.threads[0].unread, 1);
});

test("to-dos put the most urgent thing first, and disappear when done", () => {
  const c = setup();
  const todo = (id) => viewFor(c.state, id, c.ctx).todos.map((t) => t.kind);
  assert.deepEqual(todo(c.picker), ["pick"]);
  assert.deepEqual(todo(c.other), []);
  pick(c);
  assert.deepEqual(todo(c.other), ["rate"]);
  act(c.state, c.ctx, c.other, "rate", { roundId: c.r.id, stars: 4 });
  assert.deepEqual(todo(c.other), []);
});

test("stats say how many more ratings are needed and whether it's still possible", () => {
  const c = setup();
  pick(c);
  let s = viewFor(c.state, "bob", c.ctx).stats;
  assert.deepEqual([s.needed, s.roundsLeft, s.canStillQualify, s.odds], [3, 4, true, null]);
  act(c.state, c.ctx, "bob", "rate", { roundId: c.r.id, stars: 4 });
  s = viewFor(c.state, "bob", c.ctx).stats;
  assert.deepEqual([s.needed, s.roundsLeft, s.points], [2, 3, 1]);
});

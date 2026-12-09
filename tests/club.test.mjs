// The club's rules: schedule, draw, picking, rating, voting, points, raffle, Golden Ticket and Plex checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTINGS } from "../js/club/settings.js";
import { moment, mondayOf, roundTimes, localParts, addDays, HOUR } from "../js/club/time.js";
import { CATEGORIES, byId } from "../js/club/categories.js";
import { drawPairs, filmsFor } from "../js/club/draw.js";
import { newClub, addMember, retireMember, startClub, act, tick, plexDue, applyPlex, upcomingEvent, ClubError } from "../js/club/engine.js";
import { roundPoints, seasonTotals, guessHit, voteResult, groupScore, winShare } from "../js/club/scoring.js";
import { favoritesFromAnswers, normalize } from "../js/club/favorites.js";
import { watchable } from "../js/club/draw.js";
import { FILMS } from "../js/club/sample-films.js";

const TZ = "America/Los_Angeles";
const S = structuredClone(SETTINGS);
S.draw.minFilms = 4;
S.draw.minPersonFilms = 3;

function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// A started club with members a, b, c... ("a" is the admin).
function club(count = 4, seed = 1, start = "2026-11-30") {
  const state = newClub();
  const ids = [..."abcdefghijklm"].slice(0, count);
  for (const id of ids) addMember(state, { id, name: id.toUpperCase(), isAdmin: id === "a" });
  const ctx = { s: S, films: FILMS, year: 2026, rng: seeded(seed), now: moment(start, "09:00", TZ) };
  startClub(state, ctx);
  return { state, ctx, ids, r: state.rounds[0], picker: state.rounds[0].pickerId };
}
function pickNow(c, r = c.state.rounds.at(-1)) {
  for (let pair = 0; pair < 5; pair++) act(c.state, c.ctx, r.pickerId, "choose", { pair, side: 0 });
  act(c.state, c.ctx, r.pickerId, "revealMovies");
  act(c.state, c.ctx, r.pickerId, "pick", { index: 0 });
}
function go(c, at) { c.ctx.now = at; tick(c.state, c.ctx); }
const rate = (c, id, extra = {}, roundId = c.r.id) => act(c.state, c.ctx, id, "rate", { roundId, stars: 4, ...extra });
const kinds = (c, id) => (c.state.inbox[id] ?? []).map((n) => n.kind);
const entryOf = (r, id) => r.ratings[id].entry;

// ---------- dates ----------
test("wall-clock times stay right across both clock changes", () => {
  for (const day of ["2026-03-08", "2026-11-01", "2026-07-04"]) {
    assert.deepEqual(localParts(moment(day, "21:00", TZ), TZ), { day, hour: 21, minute: 0 });
  }
  assert.equal(mondayOf(moment("2026-12-06", "23:30", TZ), TZ), "2026-11-30");
  assert.equal(mondayOf(moment("2026-11-30", "00:10", TZ), TZ), "2026-11-30");
});

test("a round runs Monday to Sunday, opens the Sunday night before, and its reveal is the Friday after", () => {
  const t = roundTimes("2026-11-30", SETTINGS);
  assert.deepEqual(localParts(t.open, TZ), { day: "2026-11-29", hour: 21, minute: 0 });
  assert.equal(localParts(t.autoPick, TZ).day, "2026-12-01");
  assert.equal(localParts(t.scores, TZ).day, "2026-12-06");
  assert.deepEqual(localParts(t.reveal, TZ), { day: "2026-12-11", hour: 18, minute: 0 });
});

// ---------- the draw ----------
test("draws have ten different categories within the group limits, and movies follow the rules", () => {
  for (let seed = 1; seed <= 150; seed++) {
    const c = club(5, seed);
    const all = c.r.draw.pairs.flat();
    assert.equal(new Set(all.map((x) => x.cat)).size, 10);
    for (const [group, max] of Object.entries(S.draw.limits)) assert.ok(all.filter((x) => byId[x.cat].group === group).length <= max);
    for (let pair = 0; pair < 5; pair++) act(c.state, c.ctx, c.picker, "choose", { pair, side: seed % 2 });
    act(c.state, c.ctx, c.picker, "revealMovies");
    const offers = c.r.draw.offers;
    assert.equal(new Set(offers.map((o) => o.filmId)).size, 5);
    for (const o of offers) {
      const f = FILMS[o.filmId];
      assert.ok(!f.tags.includes("sequel"));
      if (o.choice.cat !== "split") assert.ok(f.critic >= 70 || f.audience >= 70, f.title);
    }
  }
});

test("family favorites never include the picker's own, even when someone else shares it", () => {
  const c = club(3);
  const [x, y] = Object.keys(FILMS);
  c.state.members.a.favorites = [x];
  c.state.members.b.favorites = [x, y];
  const ids = filmsFor(c.state, "a", { cat: "favorite" }, c.ctx).map((f) => f.id);
  assert.deepEqual(ids, [y]);
});

test("a chosen category rests for four rounds; for a person only the name rests", () => {
  const c = club(3);
  c.r.filmId = "x";
  for (const choice of [{ cat: "comedy" }, { cat: "actor", person: "Tom Hanks" }]) {
    c.r.choice = choice;
    let actorSeen = false;
    for (let i = 0; i < 300; i++) {
      const all = drawPairs(c.state, "a", c.ctx).flat();
      if (choice.cat === "comedy") assert.ok(!all.some((x) => x.cat === "comedy"));
      assert.ok(!(choice.person && all.some((x) => x.person === choice.person)));
      actorSeen ||= all.some((x) => x.cat === "actor");
    }
    assert.ok(actorSeen);
  }
});

test("every category has movies in the practice list", () => {
  const c = club(3);
  c.state.members.b.favorites = [Object.keys(FILMS)[0]];
  for (const cat of CATEGORIES.filter((x) => !x.field)) {
    assert.ok(filmsFor(c.state, "a", { cat: cat.id }, c.ctx).length >= (cat.small ? 1 : S.draw.minFilms), cat.id);
  }
});

// ---------- picking ----------
test("only the picker can pick, and only after choosing all five", () => {
  const c = club();
  const other = c.ids.find((id) => id !== c.picker);
  assert.throws(() => act(c.state, c.ctx, other, "choose", { pair: 0, side: 0 }), ClubError);
  assert.throws(() => act(c.state, c.ctx, c.picker, "choose", { pair: 3, side: 0 }), ClubError);
  act(c.state, c.ctx, c.picker, "choose", { pair: 0, side: 0 });
  act(c.state, c.ctx, c.picker, "choose", { pair: 0, side: 1 }); // changing your mind is fine
  assert.throws(() => act(c.state, c.ctx, c.picker, "revealMovies"), /every pair/);
  pickNow(c);
  assert.ok(c.r.filmId);
  assert.throws(() => act(c.state, c.ctx, c.picker, "pick", { index: 1 }), /already been picked/);
  for (const id of c.ids) assert.ok(kinds(c, id).includes("picked"));
  const said = (id) => c.state.inbox[id].find((n) => n.kind === "picked").body;
  assert.match(said(c.picker), /^Picked by you\./);
  assert.doesNotMatch(said(other), /by you/);
});

test("revealing twice never redraws, and there is one swap", () => {
  const c = club();
  for (let pair = 0; pair < 5; pair++) act(c.state, c.ctx, c.picker, "choose", { pair, side: 1 });
  act(c.state, c.ctx, c.picker, "revealMovies");
  const before = JSON.stringify(c.r.draw.offers);
  act(c.state, c.ctx, c.picker, "revealMovies");
  assert.equal(JSON.stringify(c.r.draw.offers), before);
  assert.throws(() => act(c.state, c.ctx, c.picker, "choose", { pair: 0, side: 0 }), /already been revealed/);
  const index = c.r.draw.offers.findIndex((o) => filmsFor(c.state, c.picker, o.choice, c.ctx, new Set(c.r.draw.offers.map((x) => x.filmId))).length);
  const old = c.r.draw.offers[index].filmId;
  act(c.state, c.ctx, c.picker, "swap", { index });
  assert.notEqual(c.r.draw.offers[index].filmId, old);
  assert.throws(() => act(c.state, c.ctx, c.picker, "swap", { index }), /already used/);
});

test("the app picks on Tuesday evening, from the picker's own choices, and even a late tap can't beat it", () => {
  const c = club();
  act(c.state, c.ctx, c.picker, "choose", { pair: 0, side: 1 });
  go(c, c.r.times.pickNudge);
  go(c, c.r.times.autoPick - 1);
  assert.equal(c.r.filmId, null);
  assert.ok(kinds(c, c.picker).includes("turn_nudge"));
  c.ctx.now = c.r.times.autoPick;
  assert.throws(() => act(c.state, c.ctx, c.picker, "choose", { pair: 1, side: 0 }), /already been picked/);
  assert.equal(c.r.pickedBy, "app");
  assert.equal(c.r.draw.choices[0], 1);
  assert.ok(c.r.draw.offers.some((o) => o.filmId === c.r.filmId));
});

test("a Golden Ticket picks any movie except a repeat, and is used up", () => {
  const c = club(2);
  c.state.tickets[c.picker] = 1;
  const low = Object.values(FILMS).find((f) => f.critic < 70 && f.audience < 70)?.id ?? Object.keys(FILMS)[0];
  act(c.state, c.ctx, c.picker, "useTicket", { filmId: low });
  assert.equal(c.r.pickedBy, "ticket");
  assert.equal(c.state.tickets[c.picker], 0);
  go(c, upcomingOpen(c));
  const next = c.state.rounds.at(-1);
  c.state.tickets[next.pickerId] = 1;
  assert.throws(() => act(c.state, c.ctx, next.pickerId, "useTicket", { filmId: low }), /already had/);
  assert.equal(c.state.tickets[next.pickerId], 1);
});
function upcomingOpen(c) { return moment(addDays(c.state.rounds.at(-1).id, 7), "09:00", TZ); }

// ---------- rating and points ----------
test("ratings lock on Sunday night; late ones are welcome but earn nothing and don't move the score", () => {
  const c = club();
  pickNow(c);
  rate(c, "a", { stars: 5, guess: 4 });
  rate(c, "a", { stars: 4, guess: 4 }); // editing before the deadline is fine
  rate(c, "b", { stars: 4, guess: 3 });
  rate(c, "c", { stars: 5 });
  go(c, c.r.times.scores);
  assert.throws(() => rate(c, "a", { stars: 1 }), /locked/);
  rate(c, "d", { stars: 1, guess: 4.3, text: "Late but here" });
  rate(c, "d", { stars: 2, text: "Edited" });
  assert.equal(groupScore(c.r).count, 3);
  assert.equal(guessHit(c.r, "a", S), true); // average 4.33: a guessed 4, b guessed 3, so a is closest
  assert.equal(guessHit(c.r, "b", S), false);
  assert.deepEqual([roundPoints(c.r, "a", S).total, roundPoints(c.r, "c", S).total, roundPoints(c.r, "d", S).total], [2, 1, 0]);
  assert.equal(seasonTotals(c.state, 1, S).find((t) => t.id === "d").rated, 0);
});

test("the closest guess wins (ties share it), but only once at least three people rated", () => {
  const c = club(5);
  pickNow(c);
  rate(c, "a", { stars: 4, guess: 2 });
  rate(c, "b", { stars: 4, guess: 4.5 });
  assert.equal(guessHit(c.r, "a", S), null);
  rate(c, "c", { stars: 4, guess: 3.5 });
  rate(c, "d", { stars: 4 });
  assert.deepEqual(["a", "b", "c", "d"].map((id) => guessHit(c.r, id, S)), [false, true, true, null]); // b and c are both 0.5 away
  assert.equal(roundPoints(c.r, "b", S).guess, 0); // not public until Sunday night
  go(c, c.r.times.scores);
  assert.deepEqual(["a", "b", "c"].map((id) => roundPoints(c.r, id, S).guess), [0, 1, 1]);
  rate(c, "e", { stars: 1, guess: 4.3 }); // late: neither counts nor changes the winner
  assert.equal(guessHit(c.r, "b", S), true);
});

test("starting late in the week (Sunday night) begins next Monday's round, with nothing firing at once", () => {
  const c = club();
  const state = newClub();
  for (const id of ["a", "b", "c"]) addMember(state, { id, name: id.toUpperCase(), isAdmin: id === "a" });
  const sunday = moment("2026-12-06", "20:30", TZ);
  const ctx = { ...c.ctx, now: sunday };
  startClub(state, ctx);
  assert.equal(state.rounds[0].id, "2026-12-07");
  tick(state, ctx);
  assert.equal(state.rounds[0].filmId, null); // not auto-picked
  assert.deepEqual(Object.keys(state.rounds[0].done), ["open"]);
  // Monday morning and Tuesday afternoon starts keep that week.
  for (const [day, week] of [["2026-12-07", "2026-12-07"], ["2026-12-08", "2026-12-07"], ["2026-12-09", "2026-12-14"]]) {
    const s2 = newClub();
    addMember(s2, { id: "a", name: "A", isAdmin: true }); addMember(s2, { id: "b", name: "B" });
    startClub(s2, { ...c.ctx, now: moment(day, "08:00", TZ) });
    assert.equal(s2.rounds[0].id, week, day);
  }
});

test("bad input is refused", () => {
  const c = club();
  pickNow(c);
  for (const bad of [{ stars: 0 }, { stars: 6 }, { stars: 5.5 }, { stars: 2.25 }, { stars: "4" }, { guess: 9 }, { guess: "4" }, { gif: "https://evil.example/x.gif" }, { gif: "javascript:alert(1)" }]) assert.throws(() => rate(c, "a", bad), ClubError);
  assert.throws(() => act(c.state, c.ctx, "stranger", "rate", {}), /not a member/);
  // Half stars are fine, and count toward the score as they are.
  rate(c, "a", { stars: 3.5 });
  rate(c, "b", { stars: 0.5 });
  assert.equal(c.r.ratings.a.stars, 3.5);
  assert.deepEqual(groupScore(c.r).breakdown, [1, 0, 0, 1, 0]);
  assert.throws(() => act(c.state, c.ctx, "a", "constructor", {}), /Unknown action/);
});

// ---------- voting ----------
test("voting: on-time raters only, never yourself, changeable, 3 points for a win, split between tied winners", () => {
  const c = club();
  pickNow(c);
  rate(c, "a", { text: "Funny" });
  rate(c, "b", { gif: "data:image/gif;base64,AAAA" });
  rate(c, "c");
  const vote = (id, author) => act(c.state, c.ctx, id, "vote", { roundId: c.r.id, entry: entryOf(c.r, author) });
  assert.throws(() => vote("c", "a"), /isn’t open/);
  go(c, c.r.times.scores);
  assert.throws(() => vote("a", "a"), /your own/);
  assert.throws(() => vote("a", "c"), /couldn’t find/); // stars only, so not in the running
  rate(c, "d", { text: "Late" });
  assert.throws(() => vote("d", "a"), /on time/);
  vote("a", "b"); vote("b", "a"); vote("c", "a"); vote("c", "b"); vote("c", "a");
  assert.deepEqual(voteResult(c.r).winners, ["a"]);
  assert.equal(roundPoints(c.r, "a", S).win, 0); // still secret
  act(c.state, c.ctx, "c", "vote", { roundId: c.r.id, entry: entryOf(c.r, "b") });
  go(c, c.r.times.reveal - 1);
  assert.equal(c.r.done.reveal, undefined); // everyone has voted, but the reveal waits for Friday
  go(c, c.r.times.reveal);
  assert.throws(() => vote("c", "a"), /isn’t open/);
  assert.equal(roundPoints(c.r, "b", S).total, 1 + 1 + 3);
  c.r.votes.c = "a"; c.r.votes.d = "b";
  assert.deepEqual(voteResult(c.r).winners.sort(), ["a", "b"]);
  assert.deepEqual(["a", "b"].map((id) => roundPoints(c.r, id, S).win), [2, 2]);
  assert.deepEqual([0, 1, 2, 3, 4, 7].map((n) => winShare(S, n)), [3, 3, 2, 1, 1, 1]);
});

test("with fewer than two reviews there is no vote and no winner", () => {
  const c = club();
  pickNow(c);
  rate(c, "a", { text: "Only one" });
  rate(c, "b");
  go(c, c.r.times.scores);
  assert.equal(c.r.voting, false);
  assert.throws(() => act(c.state, c.ctx, "b", "vote", { roundId: c.r.id, entry: entryOf(c.r, "a") }), /isn’t open/);
  go(c, c.r.times.reveal);
  assert.ok(!kinds(c, "b").includes("vote_nudge"));
  assert.equal(voteResult(c.r).winners.length, 0);
});

test("replies and reactions open on Sunday night for the mystery reviews, and for everything after Friday", () => {
  const c = club();
  pickNow(c);
  rate(c, "a", { text: "Great" });
  rate(c, "b", { text: "Awful" });
  rate(c, "c");
  const at = { roundId: c.r.id, entry: entryOf(c.r, "a") };
  assert.throws(() => act(c.state, c.ctx, "b", "reply", { ...at, text: "Too soon" }), /Sunday night/);
  go(c, c.r.times.scores);
  act(c.state, c.ctx, "b", "react", { ...at, emoji: "😂" });
  act(c.state, c.ctx, "b", "react", { ...at, emoji: "😂" }); // tapping again removes it
  assert.deepEqual(c.r.reactions[at.entry], {});
  assert.throws(() => act(c.state, c.ctx, "b", "react", { ...at, emoji: "<b>" }), ClubError);
  // Stars-only ratings aren't shown until Friday, so they can't be replied to yet.
  assert.throws(() => act(c.state, c.ctx, "b", "reply", { roundId: c.r.id, entry: entryOf(c.r, "c"), text: "Hi" }), /couldn’t find/);
  act(c.state, c.ctx, "b", "reply", { ...at, text: "Really?" });
  act(c.state, c.ctx, "a", "reply", { ...at, text: "Yes really" }); // the author, still anonymous
  const toB = c.state.inbox.b.filter((n) => n.kind === "reply");
  assert.equal(toB.length, 1);
  assert.match(toB[0].title, /^The mystery reviewer replied/);
  act(c.state, c.ctx, "c", "reply", { ...at, text: "Agreed" });
  assert.equal(kinds(c, "a").filter((k) => k === "reply").length, 2);
  go(c, c.r.times.reveal);
  act(c.state, c.ctx, "b", "reply", { roundId: c.r.id, entry: entryOf(c.r, "c"), text: "Now I can" });
  act(c.state, c.ctx, "a", "reply", { ...at, text: "It was me!" });
  assert.match(c.state.inbox.b.filter((n) => n.kind === "reply").at(-1).title, /^A replied/);
});

// ---------- schedule and season ----------
test("reminders go only to people who need them, once, and never hours late", () => {
  const c = club();
  pickNow(c);
  rate(c, "a", { text: "x" });
  go(c, c.r.times.lastCall); go(c, c.r.times.lastCall + 1);
  assert.equal(kinds(c, "a").filter((k) => k.startsWith("last") || k.startsWith("rate")).length, 0);
  assert.equal(kinds(c, "b").filter((k) => k === "last_call").length, 1);
  const late = club();
  pickNow(late);
  go(late, late.r.times.scores + 1); // the server was down all weekend
  assert.ok(!kinds(late, "b").includes("rate_nudge"));
  assert.ok(kinds(late, "b").includes("scores"));
});

test("a full season: everyone picks once, no repeats, one Golden Ticket, only qualified people can win", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const c = club(13, seed);
    const slacker = "m";
    while (!c.state.seasons[0].result) {
      const e = upcomingEvent(c.state, c.ctx);
      const r = c.state.rounds.at(-1);
      // The next round now opens at the same moment a score comes out (Sunday 9pm), so find the round by its time.
      const due = c.state.rounds.find((x) => x.times.scores === e.at && !x.done.scores);
      if (due) for (const id of c.ids) if (id !== slacker || due.number <= 7) rate(c, id, { guess: 4, text: "ok" }, due.id);
      if (e.name === "reveal" && e.round.number === 1) act(c.state, c.ctx, "a", "vote", { roundId: e.round.id, entry: entryOf(e.round, "b") });
      go(c, e.at);
    }
    const { order, minRatings, result } = c.state.seasons[0];
    const played = c.state.rounds.filter((r) => r.season === 1);
    assert.equal(minRatings, 8);
    assert.deepEqual(played.map((r) => r.pickerId), order);
    assert.equal(new Set(order).size, 13);
    assert.equal(new Set(c.state.rounds.map((r) => r.filmId)).size, c.state.rounds.length);
    assert.ok(!result.entries.some((x) => x.id === slacker));
    assert.notEqual(result.raffleWinner, slacker);
    assert.equal(c.state.tickets[result.raffleWinner], 1);
    assert.deepEqual(result.crowned, ["b"]);
    // Season 2 began the Monday before season 1's last reveal, and nobody picks twice in a row.
    assert.equal(c.state.seasons.length, 2);
    assert.notEqual(c.state.seasons[1].order[0], order.at(-1));
  }
});

test("someone who joins gets the season's last turn; someone who leaves loses theirs", () => {
  const c = club(4);
  addMember(c.state, { id: "z", name: "Z" });
  assert.equal(c.state.seasons[0].order.at(-1), "z");
  const leaver = c.state.seasons[0].order[2];
  retireMember(c.state, leaver);
  assert.ok(!c.state.seasons[0].order.includes(leaver));
  assert.throws(() => act(c.state, c.ctx, leaver, "readInbox"), /not a member/);
});

// ---------- messages and Plex ----------
test("messages reach the admin, replies come back, and members can't pose as the admin", () => {
  const c = club();
  act(c.state, c.ctx, "b", "sendMessage", { text: "Help!" });
  assert.ok(kinds(c, "a").includes("message"));
  assert.throws(() => act(c.state, c.ctx, "c", "sendMessage", { to: "b", text: "I’m the admin" }), /Only an admin/);
  act(c.state, c.ctx, "a", "readMessages", { thread: "b" });
  act(c.state, c.ctx, "a", "sendMessage", { to: "b", text: "On it" });
  assert.deepEqual(c.state.threads.b.map((m) => [m.fromAdmin, m.seen]), [[false, true], [true, false]]);
  assert.throws(() => act(c.state, c.ctx, "c", "readMessages", { thread: "b" }), /Only an admin/);
});

test("Plex: checked hourly, admin told after 3 hours then daily in waking hours, members never told", () => {
  const c = club();
  pickNow(c);
  const alerts = () => kinds(c, "a").filter((k) => k === "plex_admin").length;
  assert.equal(plexDue(c.state, c.ctx).length, 1);
  applyPlex(c.state, c.ctx, c.r.id, "requested");
  assert.equal(plexDue(c.state, c.ctx).length, 0);
  const start = c.ctx.now;
  for (let h = 1; h <= 72; h++) {
    c.ctx.now = start + h * HOUR;
    assert.equal(plexDue(c.state, c.ctx).length, 1);
    applyPlex(c.state, c.ctx, c.r.id, "requested");
    if (h === 2) assert.equal(alerts(), 0);
    if (h === 3) assert.equal(alerts(), 1);
  }
  assert.equal(alerts(), 3);
  assert.ok(!kinds(c, "b").includes("plex_admin"));
  const before = kinds(c, "b");
  applyPlex(c.state, c.ctx, c.r.id, "available");
  assert.deepEqual(kinds(c, "b"), before);
  assert.equal(plexDue(c.state, c.ctx).length, 0);
});

test("Plex: a failed request alerts the admin right away, but not in the middle of the night", () => {
  const c = club();
  pickNow(c);
  applyPlex(c.state, { ...c.ctx, now: moment("2026-12-01", "02:00", TZ) }, c.r.id, "failed");
  assert.ok(!kinds(c, "a").includes("plex_admin"));
  applyPlex(c.state, { ...c.ctx, now: moment("2026-12-01", "09:00", TZ) }, c.r.id, "failed");
  assert.ok(kinds(c, "a").includes("plex_admin"));
});

test("favorites typed by hand are matched to movies, forgiving case, \"The\", years and partial titles", () => {
  const got = favoritesFromAnswers(["heat", "Princess Bride", "Back to the Future (1985)", "Zzz Nope", "", "HEAT"], FILMS);
  assert.deepEqual(got.ids.map((id) => FILMS[id].title), ["Heat", "The Princess Bride", "Back to the Future"]);
  assert.deepEqual(got.unmatched, ["Zzz Nope"]);
  assert.equal(normalize("The  Godfather: Part II!"), "godfather part ii");
});

test("a movie is only offered once it can be watched at home", () => {
  const day = 24 * 3600e3;
  const now = Date.parse("2026-12-06T12:00:00Z");
  const ctx = { s: S, now, year: 2026 };
  const film = (over) => ({ year: 2026, ...over });
  assert.equal(watchable(film({ released: now - 30 * day, home: now - 5 * day }), ctx), false); // too new, even with a home release
  assert.equal(watchable(film({ released: now - 120 * day, home: null }), ctx), false); // no digital or disc release yet
  assert.equal(watchable(film({ released: now - 120 * day, home: now - 10 * day }), ctx), true);
  assert.equal(watchable(film({ released: now - 120 * day, home: now + 10 * day }), ctx), false); // announced, not out
  assert.equal(watchable(film({ released: now - 600 * day, home: null }), ctx), true); // older films often lack the date
  assert.equal(watchable({ year: 2026 }, ctx), false); // old data, this year: wait for the dates
  assert.equal(watchable({ year: 1999 }, ctx), true);
});

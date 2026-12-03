// Practice mode: a pretend club that lives only in this browser. It runs the real rules with made-up members, a
// clock you control, and a pretend Plex. It never reads or writes the real club.
import { SETTINGS } from "./settings.js";
import { FILMS } from "./sample-films.js";
import { mondayOf, addDays, moment, localParts, HOUR } from "./time.js";
import { newClub, addMember, startClub, act, tick, plexDue, applyPlex, watched, upcomingEvent, wantsPush, REACTIONS } from "./engine.js";
import { contestEntries, canVote } from "./scoring.js";
import { pickOne } from "./draw.js";
import { viewFor } from "./view.js";

const KEY = "hmc-practice-v1";
export const OWNER = "sam";
const NAMES = ["Sam", "Nora", "Walt", "Priya", "Theo", "Gus", "Ivy", "Rosa", "Felix", "June", "Otis", "Mabel", "Leo"];

// The practice movie list is small, so categories need fewer movies than they will in the real club.
export const PRACTICE_SETTINGS = { ...SETTINGS, draw: { ...SETTINGS.draw, minFilms: 4, minPersonFilms: 3 } };

const REVIEWS = [
  "I called the ending in the first ten minutes and I will not be taking questions.",
  "Loved it. Laughed, cried, spilled the popcorn.",
  "Good movie, but it could have been twenty minutes shorter.",
  "The dog was the best actor in this and nobody can change my mind.",
  "I fell asleep. Twice. On different days.",
  "Why have I never seen this before? Instant favorite.",
  "Solid. Would watch again on a rainy Sunday.",
  "Everyone in this movie needed one honest conversation and it would have been over in five minutes.",
  "I had to pause it to yell at the TV, so it was doing something right.",
  "The soundtrack gets five stars all on its own.",
  "My snacks ran out before my patience did. That’s high praise.",
  "Not my usual kind of movie, but I’m really glad I watched it.",
  "I still don’t understand what happened, but it looked amazing.",
  "Whoever picked this owes me two hours and an apology.",
  "This is exactly what movie night is for.",
];
const REPLIES = ["Ha! I thought the same thing.", "We did not watch the same movie.", "I KNEW this was you.", "Best review of the week.", "Respectfully, no."];

// Stand-ins for GIFs: tiny animated pictures, so practice mode needs no outside GIF service.
const pretendGif = (emoji, color, move) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="${color}"/><g><text x="160" y="135" font-size="100" text-anchor="middle">${emoji}</text>${move}</g></svg>`)}`;
export const PRACTICE_GIFS = [
  pretendGif("🍿", "#3b1d2e", `<animateTransform attributeName="transform" type="translate" values="0 0;0 -22;0 0" dur="0.7s" repeatCount="indefinite"/>`),
  pretendGif("😴", "#1b2a4d", `<animateTransform attributeName="transform" type="rotate" values="-8 160 100;8 160 100;-8 160 100" dur="2.4s" repeatCount="indefinite"/>`),
  pretendGif("🤯", "#4a2a12", `<animateTransform attributeName="transform" type="translate" values="-4 0;4 0;-4 0" dur="0.15s" repeatCount="indefinite"/>`),
  pretendGif("👏", "#173d35", `<animateTransform attributeName="transform" type="rotate" values="-12 160 100;12 160 100;-12 160 100" dur="0.5s" repeatCount="indefinite"/>`),
];

export const PLEX_MODES = { instant: "Already on Plex", later: "Arrives after 5 hours", never: "Never arrives", failed: "The request fails" };

// opts.storage: localStorage-like (or null). opts.rng: for tests. opts.today: ms.
export function makePractice({ storage = null, rng = Math.random, today = Date.now() } = {}) {
  let club; // { state, now, me, plexMode }
  const films = { ...FILMS };
  const s = PRACTICE_SETTINGS;
  const ctxAt = (now, random = rng) => ({ s, films, rng: random, now, year: Number(localParts(now, s.timeZone).day.slice(0, 4)) });
  const ctx = () => ctxAt(club.now);

  function save() {
    try { storage?.setItem(KEY, JSON.stringify(club)); return true; } catch { return false; }
  }

  // Change a copy, and keep it only if nothing went wrong and it could be saved.
  function change(fn) {
    const before = club;
    const known = new Set((before.state.inbox[before.me] ?? []).map((n) => n.id));
    club = structuredClone(before);
    try {
      fn();
      checkPlex(club.now);
    } catch (e) { club = before; throw e; }
    if (!save()) { club = before; throw new Error("This browser’s practice storage is full. Try a smaller GIF, or start practice over."); }
    const fresh = (club.state.inbox[club.me] ?? []).filter((n) => !known.has(n.id));
    return fresh.filter((n) => wantsPush(club.state.members[club.me], n.kind));
  }

  function checkPlex(now) {
    const c = ctxAt(now);
    for (const r of plexDue(club.state, c)) {
      const arrived = club.plexMode === "instant" || (club.plexMode === "later" && now - r.pickedAt >= 5 * HOUR);
      applyPlex(club.state, c, r.id, arrived ? "available" : club.plexMode === "failed" ? "failed" : "requested");
    }
  }

  // ---------- pretend members ----------
  const chance = (p) => rng() < p;

  function botsAct(now, event, skip) {
    const { state } = club;
    const c = ctxAt(now);
    const bots = Object.keys(state.members).filter((id) => !skip.has(id));
    const current = state.rounds.at(-1);
    if (!current.filmId && bots.includes(current.pickerId)) {
      const { draw } = current;
      while (draw.choices.length < draw.pairs.length) act(state, c, current.pickerId, "choose", { pair: draw.choices.length, side: pickOne([0, 1], rng) });
      act(state, c, current.pickerId, "revealMovies");
      act(state, c, current.pickerId, "pick", { index: Math.floor(rng() * draw.offers.length) });
    }
    if (current.filmId && (event.name === "rateNudge" || event.name === "scores")) {
      const mood = 2 + Math.floor(rng() * 3); // a movie people broadly agree on, give or take
      for (const id of bots) {
        if (current.ratings[id] || !chance(event.name === "scores" ? 0.8 : 0.4)) continue;
        const stars = Math.min(5, Math.max(1, mood + pickOne([-1, -0.5, 0, 0, 0.5, 1], rng)));
        const guess = chance(0.8) ? Math.min(5, Math.max(1, Math.round((mood + rng()) * 10) / 10)) : null;
        const used = new Set(Object.values(current.ratings).map((x) => x.text));
        const fresh = REVIEWS.filter((t) => !used.has(t));
        act(state, c, id, "rate", { roundId: current.id, stars, guess, text: chance(0.6) && fresh.length ? pickOne(fresh, rng) : "", gif: chance(0.2) ? pickOne(PRACTICE_GIFS, rng) : null });
      }
    }
    if (event.name === "voteNudge" || event.name === "reveal") {
      const r = event.round;
      for (const id of bots) {
        const options = contestEntries(r).filter((author) => author !== id);
        if (!canVote(r, id) || r.votes[id] || !options.length || !chance(event.name === "reveal" ? 0.85 : 0.5)) continue;
        act(state, c, id, "vote", { roundId: r.id, entry: r.ratings[pickOne(options, rng)].entry });
      }
    }
  }

  function botsChat(now, r, skip) {
    const { state } = club;
    const bots = Object.keys(state.members).filter((id) => !skip.has(id));
    // Before Friday only the mystery reviews are open; after it, everything.
    const open = r.done.reveal ? Object.keys(r.ratings) : contestEntries(r);
    for (const { entry } of open.map((id) => r.ratings[id])) {
      for (const id of bots) if (chance(0.25)) act(state, ctxAt(now), id, "react", { roundId: r.id, entry, emoji: pickOne(REACTIONS, rng) });
      if (chance(0.3)) act(state, ctxAt(now), pickOne(bots, rng), "reply", { roundId: r.id, entry, text: pickOne(REPLIES, rng) });
    }
  }

  // Move the clock to the next thing on the schedule. `skip` = people the pretend members don't act for.
  function step(skip) {
    const event = upcomingEvent(club.state, ctx());
    const before = Math.max(club.now, event.at - 60e3);
    for (let t = club.now + HOUR; t < before; t += HOUR) checkPlex(t);
    botsAct(before, event, skip);
    checkPlex(before);
    club.now = event.at;
    tick(club.state, ctx());
    if (event.name === "reveal" || (event.name === "scores" && event.round.voting)) botsChat(club.now, event.round, skip);
    return event;
  }

  const mySkips = () => new Set([OWNER, club.me]);
  const nobody = new Set();

  function stepUntil(done, limit = 400) {
    for (let i = 0; i < limit; i++) { step(nobody); if (done()) return; }
    throw new Error("Couldn’t get there.");
  }

  // Opens on a Monday morning with the owner about to pick, last week's vote still open, and three finished weeks.
  function reset() {
    const thisMonday = mondayOf(today, s.timeZone);
    const start = moment(addDays(thisMonday, -28), "09:00", s.timeZone);
    const state = newClub();
    const ids = Object.keys(films);
    for (const name of NAMES) {
      const favorites = [];
      while (favorites.length < 3) { const f = pickOne(ids, rng); if (!favorites.includes(f)) favorites.push(f); }
      addMember(state, { id: name.toLowerCase(), name, isAdmin: name.toLowerCase() === OWNER, favorites });
    }
    club = { state, now: start, me: OWNER, plexMode: "later" };
    startClub(state, ctx());
    // Give the owner the fifth turn. Round one's turn (and draw) already belongs to whoever is first.
    const { order } = state.seasons[0];
    const at = order.indexOf(OWNER);
    if (at === 0) return reset();
    [order[at], order[4]] = [order[4], order[at]];
    stepUntil(() => state.rounds.length === 5);
    // Leave the open vote for the owner to try, and keep the inbox short.
    delete state.rounds[3].votes[OWNER];
    for (const list of Object.values(state.inbox)) for (const n of list.slice(0, -2)) n.read = true;
    act(state, ctx(), "walt", "sendMessage", { text: "Hi! Where do I find last week’s movie?" });
    save();
  }

  try { club = JSON.parse(storage?.getItem(KEY) ?? "null"); } catch { club = null; }
  if (!club?.state?.rounds?.length) reset();

  return {
    practice: true,
    films,
    view: () => ({ ...viewFor(club.state, club.me, ctx()), avatars: club.avatars ?? {} }),
    async setAvatar(image) { change(() => { club.avatars ??= {}; if (image) club.avatars[club.me] = image; else delete club.avatars[club.me]; }); },
    // Returns the notifications this person would have been sent.
    act: async (name, args) => change(() => act(club.state, ctx(), club.me, name, args)),
    async searchFilms(q) {
      const typed = q.trim().toLowerCase();
      if (typed.length < 2) return [];
      return Object.values(films).filter((f) => f.title.toLowerCase().includes(typed))
        .sort((a, b) => b.title.toLowerCase().startsWith(typed) - a.title.toLowerCase().startsWith(typed) || b.fame - a.fame).slice(0, 8);
    },
    controls: {
      info: () => ({ now: club.now, me: club.me, plexMode: club.plexMode, next: upcomingEvent(club.state, ctx()) }),
      next: () => change(() => step(mySkips())),
      toMyTurn: () => change(() => stepUntil(() => { const r = club.state.rounds.at(-1); return r.pickerId === club.me && !r.filmId; })),
      toSeasonEnd: () => change(() => { const n = club.state.seasons.find((x) => !x.result).number; stepUntil(() => club.state.seasons[n - 1].result); }),
      toNewYear: () => change(() => {
        const year = String(ctx().year);
        stepUntil(() => String(ctx().year) > year && club.state.rounds.filter((r) => r.id.startsWith(year)).every((r) => r.done.reveal));
      }),
      giveTicket: () => change(() => { club.state.tickets[club.me] = (club.state.tickets[club.me] ?? 0) + 1; }),
      finishWatching: () => change(() => {
        const r = club.state.rounds.findLast((x) => x.filmId && !x.done.scores);
        if (!r) throw new Error("There’s no movie being watched right now.");
        if (r.ratings[club.me]) throw new Error("You’ve already rated this one, so there’s no reminder.");
        watched(club.state, ctx(), r.id, club.me);
      }),
      setPlex: (mode) => change(() => { club.plexMode = mode; }),
      viewAs(id) { club.me = id; save(); },
      reset() { reset(); },
    },
  };
}

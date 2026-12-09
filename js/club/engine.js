// The club's rules: what each person may do, and what happens on a schedule. Pure code with no browser or
// database, so practice mode and the real club run exactly the same rules.
//
// `state` is the whole club. ctx = { s: settings, now: ms, rng, films: { id: film }, year }.
// Every function here CHANGES state, so callers hand in a copy and keep it only if nothing threw.
import { drawPairs, drawOffers, drawOffer, pickOne, shuffle, usedFilms, filmsFor, watchable } from "./draw.js";
import { roundTimes, mondayOf, addDays, moment, sayWhen, localParts, HOUR } from "./time.js";
import { seasonTotals, voteResult, groupScore, contestEntries, canVote } from "./scoring.js";
import { isKlipyUrl } from "./gifs.js";

export class ClubError extends Error {}
const need = (ok, message) => { if (!ok) throw new ClubError(message); };
const randomId = (rng) => Math.floor(rng() * 36 ** 8).toString(36).padStart(8, "0");

// ---------- setting up ----------
export function newClub() {
  return { version: 1, members: {}, seasons: [], rounds: [], tickets: {}, threads: {}, inbox: {}, sent: {} };
}

export function addMember(state, { id, name, isAdmin = false, favorites = [] }) {
  need(!state.members[id], "That person is already a member.");
  state.members[id] = { id, name, isAdmin, favorites, active: true, alerts: "all" };
  // Someone who joins mid-season gets the last turn of that season, if any turns are left.
  const season = state.seasons.at(-1);
  if (season && roundsIn(state, season.number).length < season.order.length) season.order.push(id);
}

// Leaves everything they did in place, but they get no more turns, reminders or raffle entries.
export function retireMember(state, id) {
  need(state.members[id], "No such member.");
  state.members[id].active = false;
  const season = state.seasons.at(-1);
  if (!season) return;
  const done = roundsIn(state, season.number).length;
  season.order = season.order.filter((m, i) => i < done || m !== id);
}

const roundsIn = (state, number) => state.rounds.filter((r) => r.season === number);
const activeIds = (state) => Object.values(state.members).filter((m) => m.active).map((m) => m.id);
const adminIds = (state) => activeIds(state).filter((id) => state.members[id].isAdmin);
export const findRound = (state, id) => {
  const r = state.rounds.find((x) => x.id === id);
  need(r, "That movie week doesn’t exist.");
  return r;
};

function startSeason(state, ctx) {
  const last = state.seasons.at(-1);
  let order = shuffle(activeIds(state), ctx.rng);
  // Nobody picks twice in a row across two seasons.
  if (order.length > 1 && last?.order.at(-1) === order[0]) order = [...order.slice(1), order[0]];
  state.seasons.push({ number: (last?.number ?? 0) + 1, order, minRatings: Math.ceil(order.length * ctx.s.raffleShare), result: null });
}

// The Monday the first round belongs to: this week's, unless the club is started after Tuesday morning,
// when most of that week is already gone (and the app would auto-pick at once). Then it's next week's,
// and the first picker can still start choosing straight away.
export function firstMonday(ctx) {
  const monday = mondayOf(ctx.now, ctx.s.timeZone);
  return ctx.now > moment(monday, "09:00", ctx.s.timeZone) + 24 * HOUR ? addDays(monday, 7) : monday;
}

export function startClub(state, ctx) {
  need(!state.rounds.length, "The club has already started.");
  startSeason(state, ctx);
  openRound(state, ctx, firstMonday(ctx));
}

function openRound(state, ctx, monday) {
  const season = state.seasons.at(-1);
  if (roundsIn(state, season.number).length >= season.order.length) startSeason(state, ctx);
  const current = state.seasons.at(-1);
  const pickerId = current.order[roundsIn(state, current.number).length];
  const round = {
    id: monday, number: state.rounds.length + 1, season: current.number, pickerId,
    // Saved with the round, so changing the schedule only affects later rounds.
    times: roundTimes(monday, ctx.s), done: { open: ctx.now },
    draw: { pairs: drawPairs(state, pickerId, ctx), choices: [], offers: null, swapped: false },
    filmId: null, choice: null, pickedBy: null, pickedAt: null, plex: null,
    ratings: {}, votes: {}, reactions: {}, replies: {},
  };
  state.rounds.push(round);
  notify(state, ctx, [pickerId], "turn", round.id, "It’s your turn to pick!", `Choose this week’s movie by ${sayWhen(round.times.autoPick, ctx.s.timeZone)}.`, "pick");
}

// ---------- notifications ----------
// Everyone keeps an inbox in the app; whoever runs the engine also pushes new ones to phones.
// `key` makes each one once-only. `route` is the screen it opens.
export const ESSENTIAL = new Set(["turn", "turn_nudge", "picked", "last_call", "reveal", "raffle", "message", "plex_admin"]);

// `body` may be a function of the person it's for, so each can be told it their own way ("Picked by you").
export function notify(state, ctx, ids, kind, key, title, body, route) {
  for (const id of ids) {
    if (!state.members[id]?.active) continue;
    const once = `${id}|${kind}|${key}`;
    if (state.sent[once]) continue;
    state.sent[once] = 1;
    (state.inbox[id] ??= []).push({ id: once, kind, title, body: typeof body === "function" ? body(id) : body, route, at: ctx.now, read: false });
  }
}
export const wantsPush = (member, kind) => member.alerts === "all" || ESSENTIAL.has(kind);

// ---------- the schedule ----------
const title = (ctx, r) => ctx.films[r.filmId]?.title ?? "this week’s movie";
const notRated = (state, r) => activeIds(state).filter((id) => !r.ratings[id]);

const EVENTS = {
  pickNudge(state, ctx, r) {
    if (!r.filmId) notify(state, ctx, [r.pickerId], "turn_nudge", r.id, "Don’t forget to pick!", `If you haven’t chosen by ${sayWhen(r.times.autoPick, ctx.s.timeZone)}, the app will pick for you.`, "pick");
  },
  autoPick(state, ctx, r) {
    if (r.filmId) return;
    const { draw } = r;
    for (const pair of draw.pairs.slice(draw.choices.length)) draw.choices.push(pickOne([0, 1], ctx.rng));
    draw.offers ??= drawOffers(state, r.pickerId, keptChoices(draw), ctx);
    const offer = pickOne(draw.offers, ctx.rng);
    setFilm(state, ctx, r, offer.filmId, offer.choice, "app");
  },
  rateNudge(state, ctx, r) {
    notify(state, ctx, notRated(state, r), "rate_nudge", r.id, `Movie weekend: ${title(ctx, r)}`, `Watch it and rate it by ${sayWhen(r.times.scores, ctx.s.timeZone)} to earn your points.`, `rate/${r.id}`);
  },
  lastCall(state, ctx, r) {
    notify(state, ctx, notRated(state, r), "last_call", r.id, "Last call for ratings", `Rate ${title(ctx, r)} by ${sayWhen(r.times.scores, ctx.s.timeZone)}. After that you can still review it, but it won’t earn points.`, `rate/${r.id}`);
  },
  scores(state, ctx, r) {
    const score = groupScore(r);
    const voting = contestEntries(r).length >= ctx.s.minEntries;
    r.voting = voting;
    const body = score.count === 0 ? "Nobody rated this one in time."
      : voting ? "Read the mystery reviews, chat about them, and vote for your favorite. Names are revealed Friday." : "There weren’t enough reviews for a vote this week.";
    notify(state, ctx, activeIds(state), "scores", r.id, `The score for ${title(ctx, r)} is in!`, body, `movie/${r.id}`);
  },
  voteNudge(state, ctx, r) {
    const ids = activeIds(state).filter((id) => canVote(r, id) && !r.votes[id]);
    notify(state, ctx, ids, "vote_nudge", r.id, "Vote for your favorite review", `You have until ${sayWhen(r.times.reveal, ctx.s.timeZone)}. Voting earns a point.`, `movie/${r.id}`);
  },
  reveal(state, ctx, r) {
    const { winners } = voteResult(r);
    const names = winners.map((id) => state.members[id].name).join(" and ");
    const now = state.rounds.at(-1);
    // Friday night: the reveal doubles as a nudge for the movie people should watch next.
    const next = now !== r && now.filmId ? ` This weekend’s movie: ${title(ctx, now)}.` : "";
    notify(state, ctx, activeIds(state), "reveal", r.id, "Who wrote what? The big reveal!", `${names ? `${names} won favorite review.` : `See how everyone rated ${title(ctx, r)}.`}${next}`, `movie/${r.id}`);
    const season = state.seasons.find((s) => s.number === r.season);
    const all = roundsIn(state, r.season);
    if (all.length >= season.order.length && all.at(-1) === r) endSeason(state, ctx, season);
  },
};
// Reminders are pointless if the server was down and they're hours late; the others must always happen.
const REMINDERS = new Set(["pickNudge", "rateNudge", "lastCall", "voteNudge"]);

// When the next round's picker gets their turn.
export function nextOpenAt(state, ctx) {
  const [offset, hhmm] = ctx.s.schedule.open;
  return moment(addDays(state.rounds.at(-1).id, 7 + offset), hhmm, ctx.s.timeZone);
}

// The next thing due on the schedule: { at, name, round? }
export function upcomingEvent(state, ctx) {
  if (!state.rounds.length) return null;
  const events = [{ at: nextOpenAt(state, ctx), name: "open" }];
  for (const round of state.rounds) {
    for (const name of Object.keys(EVENTS)) if (!round.done[name]) events.push({ at: round.times[name], name, round });
  }
  return events.reduce((a, b) => (b.at < a.at ? b : a));
}

// Runs everything that is due, in order. Safe to call as often as you like.
export function tick(state, ctx) {
  for (let e = upcomingEvent(state, ctx); e && e.at <= ctx.now; e = upcomingEvent(state, ctx)) {
    const then = { ...ctx, now: e.at };
    if (e.name === "open") { openRound(state, then, addDays(state.rounds.at(-1).id, 7)); continue; }
    e.round.done[e.name] = e.at;
    if (REMINDERS.has(e.name) && ctx.now - e.at > 3 * HOUR) continue;
    EVENTS[e.name](state, then, e.round);
  }
}

function endSeason(state, ctx, season) {
  const totals = seasonTotals(state, season.number, ctx.s).filter((t) => state.members[t.id].active);
  const entrants = totals.filter((t) => t.qualified && t.points > 0);
  let at = ctx.rng() * entrants.reduce((sum, t) => sum + t.points, 0);
  const raffleWinner = entrants.find((t) => (at -= t.points) < 0)?.id ?? null;
  const top = Math.max(0, ...totals.map((t) => t.points));
  const crowned = top ? totals.filter((t) => t.points === top).map((t) => t.id) : [];
  season.result = { at: ctx.now, raffleWinner, crowned, topPoints: top, entries: entrants.map(({ id, points }) => ({ id, points })) };
  if (raffleWinner) state.tickets[raffleWinner] = (state.tickets[raffleWinner] ?? 0) + 1;
  notify(state, ctx, activeIds(state), "raffle", season.number, `Season ${season.number} is a wrap!`, "The Golden Ticket raffle has been drawn. Tap to see who won.", `season/${season.number}`);
}

// ---------- picking ----------
export const keptChoices = (draw) => draw.choices.map((side, i) => draw.pairs[i][side]);

function setFilm(state, ctx, r, filmId, choice, pickedBy) {
  Object.assign(r, { filmId, choice, pickedBy, pickedAt: ctx.now, plex: { status: "checking", checkedAt: null, alertedAt: null } });
  const who = pickedBy === "app" ? "The app picked for" : pickedBy === "ticket" ? "Golden Ticket pick by" : "Picked by";
  notify(state, ctx, activeIds(state), "picked", r.id, `This week: ${title(ctx, r)}`, (id) => `${who} ${id === r.pickerId ? "you" : state.members[r.pickerId].name}. Rate it by ${sayWhen(r.times.scores, ctx.s.timeZone)}.`, "home");
}

function myTurn(state, uid) {
  const r = state.rounds.at(-1);
  need(r && r.pickerId === uid, "It isn’t your turn to pick.");
  need(!r.filmId, "This week’s movie has already been picked.");
  return r;
}

const cleanText = (value, max) => String(value ?? "").trim().slice(0, max);

// ---------- everything a member can do ----------
export const ACTIONS = {
  // side: 0 or 1. Choosing again for an earlier pair is fine until the movies are revealed.
  choose(state, ctx, uid, { pair, side }) {
    const { draw } = myTurn(state, uid);
    need(!draw.offers, "Your movies have already been revealed.");
    need(Number.isInteger(pair) && pair >= 0 && pair <= draw.choices.length && pair < draw.pairs.length && (side === 0 || side === 1), "Pick A or B.");
    draw.choices[pair] = side;
  },
  revealMovies(state, ctx, uid) {
    const r = myTurn(state, uid);
    need(r.draw.choices.length === r.draw.pairs.length, "Choose A or B for every pair first.");
    // Drawn once and saved, so nobody can redraw until they like it.
    r.draw.offers ??= drawOffers(state, uid, keptChoices(r.draw), ctx);
  },
  swap(state, ctx, uid, { index }) {
    const { draw } = myTurn(state, uid);
    need(draw.offers?.[index], "Choose a movie to swap.");
    need(!draw.swapped, "You’ve already used your swap.");
    const { choice } = draw.offers[index];
    const taken = new Set(draw.offers.map((o) => o.filmId));
    // Stay in the same category: if it has nothing else, keep the swap instead of wasting it.
    need(filmsFor(state, uid, choice, ctx, taken).length, "There’s nothing else in that category. Try swapping a different movie.");
    draw.swappedOut = draw.offers[index].filmId;
    draw.offers[index] = drawOffer(state, uid, choice, ctx, taken);
    draw.swapped = true;
  },
  pick(state, ctx, uid, { index }) {
    const r = myTurn(state, uid);
    const offer = r.draw.offers?.[index];
    need(offer, "Choose one of your movies.");
    setFilm(state, ctx, r, offer.filmId, offer.choice, "member");
  },
  useTicket(state, ctx, uid, { filmId }) {
    const r = myTurn(state, uid);
    need(state.tickets[uid] > 0, "You don’t have a Golden Ticket.");
    need(ctx.films[filmId], "We couldn’t find that movie.");
    need(watchable(ctx.films[filmId], ctx), "That movie is too new to watch at home yet.");
    need(!usedFilms(state).has(filmId), "The club has already had that movie. Pick something new!");
    state.tickets[uid] -= 1;
    setFilm(state, ctx, r, filmId, null, "ticket");
  },

  // Allowed any time after the pick. After Sunday night it still counts as a review, but is "late": no points.
  rate(state, ctx, uid, { roundId, stars, guess = null, text = "", gif = null }) {
    const r = findRound(state, roundId);
    need(r.filmId, "There’s no movie to rate yet.");
    need(typeof stars === "number" && Number.isInteger(stars * 2) && stars >= 0.5 && stars <= 5, "Choose ½ to 5 stars."); // half stars allowed
    need(guess === null || (typeof guess === "number" && guess >= 1 && guess <= 5), "Guess a score from 1 to 5.");
    // A GIF is a KLIPY link, or (practice only for now) a picture from the phone. Nothing else, so a review
    // can't load pictures from random websites.
    need(!gif || isKlipyUrl(gif) || (typeof gif === "string" && /^data:image\//.test(gif)), "That GIF can’t be used. Pick one from the GIF search.");
    const late = Boolean(r.done.scores);
    const before = r.ratings[uid];
    need(!late || !before || before.late, "Ratings are locked once the score is out.");
    r.ratings[uid] = {
      // A random id stands in for the author while votes are anonymous.
      entry: before?.entry ?? randomId(ctx.rng), stars, guess: late || guess === null ? null : Math.round(guess * 10) / 10,
      text: cleanText(text, 1000), gif: gif || null, at: ctx.now, late, firstAt: before?.firstAt ?? before?.at ?? ctx.now,
    };
  },
  vote(state, ctx, uid, { roundId, entry }) {
    const r = findRound(state, roundId);
    need(r.voting && r.done.scores && !r.done.reveal, "Voting isn’t open for this movie.");
    need(canVote(r, uid), "Only people who rated the movie on time can vote.");
    const author = contestEntries(r).find((id) => r.ratings[id].entry === entry);
    need(author, "We couldn’t find that review.");
    need(author !== uid, "You can’t vote for your own review.");
    r.votes[uid] = author;
  },
  // Reactions and replies open with the score on Sunday night. Until Friday the review's author shows as "the reviewer".
  react(state, ctx, uid, { roundId, entry, emoji }) {
    const r = findRound(state, roundId);
    entryAuthor(r, entry);
    need(REACTIONS.includes(emoji), "Choose one of the reactions.");
    const mine = (r.reactions[entry] ??= {});
    if (mine[uid] === emoji) delete mine[uid]; else mine[uid] = emoji;
  },
  reply(state, ctx, uid, { roundId, entry, text }) {
    const r = findRound(state, roundId);
    const author = entryAuthor(r, entry);
    const clean = cleanText(text, 500);
    need(clean, "Write something first.");
    const thread = (r.replies[entry] ??= []);
    const id = randomId(ctx.rng);
    const others = new Set([author, ...thread.map((x) => x.by)]);
    others.delete(uid);
    thread.push({ id, by: uid, text: clean, at: ctx.now });
    const who = uid === author && !r.done.reveal ? "The mystery reviewer" : state.members[uid].name;
    for (const other of others) {
      const whose = other === author ? "your review" : "a review you replied to";
      notify(state, ctx, [other], "reply", id, `${who} replied to ${whose}`, clean.slice(0, 120), `movie/${r.id}`);
    }
  },

  saveProfile(state, ctx, uid, { name, favorites, alerts }) {
    const me = state.members[uid];
    const clean = cleanText(name, 40);
    need(clean, "Please enter your name.");
    need(Array.isArray(favorites) && favorites.length <= 3 && new Set(favorites).size === favorites.length && favorites.every((id) => ctx.films[id]), "Choose up to three different favorite movies.");
    need(alerts === "all" || alerts === "essential", "Choose which notifications you want.");
    Object.assign(me, { name: clean, favorites, alerts });
  },
  readInbox(state, ctx, uid) { for (const n of state.inbox[uid] ?? []) n.read = true; },

  // Messages: each member has one private thread with the admins.
  sendMessage(state, ctx, uid, { text, to = uid }) {
    const fromAdmin = to !== uid;
    need(!fromAdmin || state.members[uid].isAdmin, "Only an admin can do that.");
    need(state.members[to], "No such member.");
    const clean = cleanText(text, 2000);
    need(clean, "Write a message first.");
    const id = randomId(ctx.rng);
    (state.threads[to] ??= []).push({ id, by: uid, fromAdmin, text: clean, at: ctx.now, seen: false });
    if (fromAdmin) notify(state, ctx, [to], "message", id, `${state.members[uid].name} replied to your message`, clean.slice(0, 120), "messages");
    else notify(state, ctx, adminIds(state).filter((a) => a !== uid), "message", id, `Message from ${state.members[uid].name}`, clean.slice(0, 120), `admin/${uid}`);
  },
  readMessages(state, ctx, uid, { thread = uid }) {
    const asAdmin = thread !== uid;
    need(!asAdmin || state.members[uid].isAdmin, "Only an admin can do that.");
    for (const m of state.threads[thread] ?? []) if (m.fromAdmin !== asAdmin) m.seen = true;
  },
  markOnPlex(state, ctx, uid, { roundId }) {
    need(state.members[uid].isAdmin, "Only an admin can do that.");
    need(findRound(state, roundId).plex, "There’s no movie to check yet.");
    applyPlex(state, ctx, roundId, "available");
  },
};

export const REACTIONS = ["❤️", "😂", "👏", "😮", "👎"];

// Before Friday, only the mystery reviews everyone can see are open for replies.
function entryAuthor(r, entry) {
  need(r.done.scores, "Replies and reactions open when the score comes out on Sunday night.");
  const author = (r.done.reveal ? Object.keys(r.ratings) : contestEntries(r)).find((id) => r.ratings[id].entry === entry);
  need(author, "We couldn’t find that review.");
  return author;
}

// The one way in for members. Catches up on the schedule first, so a deadline can't be beaten by a slow timer.
export function act(state, ctx, uid, name, args = {}) {
  need(state.members[uid]?.active, "You’re not a member of the club.");
  need(Object.hasOwn(ACTIONS, name), "Unknown action.");
  tick(state, ctx);
  ACTIONS[name](state, ctx, uid, args);
}

// ---------- Plex ----------
// Someone just finished watching this week's movie (Plex told us): ask them to rate it while it's fresh.
// Once per person per movie, and only while an on-time rating is still possible.
export function watched(state, ctx, roundId, uid) {
  const r = findRound(state, roundId);
  if (!r.filmId || r.done.scores || r.ratings[uid]) return;
  notify(state, ctx, [uid], "finished", r.id, `How was ${title(ctx, r)}?`, "You just finished it. Tap to rate it while it’s fresh.", `rate/${r.id}`);
}

// Rounds whose movie should be looked up now. The caller asks Seerr (requesting it if needed), then calls applyPlex.
export function plexDue(state, ctx) {
  const wait = ctx.s.plex.checkEveryHours * HOUR;
  return state.rounds.filter((r) => r.plex && r.plex.status !== "available" && !r.done.reveal
    && (r.plex.checkedAt === null || ctx.now - r.plex.checkedAt >= wait));
}

// status: available | requested | processing | failed (couldn't ask, or the request didn't work)
export function applyPlex(state, ctx, roundId, status) {
  const r = findRound(state, roundId);
  r.plex.status = status;
  r.plex.checkedAt = ctx.now;
  // Members are never messaged about Plex (the owner's choice): downloads are usually quick.
  if (status === "available") return;
  const p = ctx.s.plex;
  const { hour } = localParts(ctx.now, ctx.s.timeZone);
  const overdue = r.plex.alertedAt === null
    ? status === "failed" || ctx.now - r.pickedAt >= p.firstAlertHours * HOUR
    : ctx.now - r.plex.alertedAt >= p.repeatAlertHours * HOUR;
  if (!overdue || r.done.scores || hour < p.alertHours[0] || hour >= p.alertHours[1]) return;
  r.plex.alertedAt = ctx.now;
  const why = status === "failed" ? "Seerr couldn’t be reached, or the request didn’t go through." : "It was requested but hasn’t arrived.";
  notify(state, ctx, adminIds(state), "plex_admin", `${r.id}|${ctx.now}`, `${title(ctx, r)} isn’t on Plex yet`, `${why} I’ll keep checking every hour.`, "admin");
}

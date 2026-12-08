// The fun numbers: season and year "Wrapped", taste twins and badges. Pure, and everything is worked out
// from what is already public (revealed weeks, or scores that are out), so nothing here can leak a secret.
import { onTime, guessHit, voteResult, groupScore } from "./scoring.js";

const revealed = (state) => state.rounds.filter((r) => r.done.reveal && r.filmId);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const spread = (list) => { const m = mean(list); return Math.sqrt(mean(list.map((x) => (x - m) ** 2))); };
// Every entry that shares the highest score (ties all count), or nothing if the list is empty or all zero.
const top = (entries) => { const best = Math.max(0, ...entries.map(([, n]) => n)); return best ? { ids: entries.filter(([, n]) => n === best).map(([id]) => id), n: best } : null; };

function films(rounds, ctx) {
  return rounds.map((r) => {
    const stars = onTime(r).map((id) => r.ratings[id].stars);
    return stars.length >= 2 ? { id: r.id, title: ctx.films[r.filmId]?.title, pickerId: r.pickerId, average: mean(stars), spread: spread(stars) } : null;
  }).filter(Boolean);
}
const bestOf = (list, key, sign = 1) => [...list].sort((a, b) => sign * (b[key] - a[key]))[0] ?? null;

// The group's highlights for a set of finished weeks.
function highlights(rounds, ctx) {
  const rated = films(rounds, ctx);
  if (!rated.length) return null;
  const given = {};
  const guesses = {};
  const wins = {};
  for (const r of rounds) {
    for (const id of onTime(r)) (given[id] ??= []).push(r.ratings[id].stars);
    for (const id of onTime(r)) if (guessHit(r, id, ctx.s)) guesses[id] = (guesses[id] ?? 0) + 1;
    for (const id of voteResult(r).winners) wins[id] = (wins[id] ?? 0) + 1;
  }
  // Only people who rated at least 3 movies, so one grumpy night doesn't make someone "the harshest".
  const raters = Object.entries(given).filter(([, s]) => s.length >= 3).map(([id, s]) => ({ id, average: mean(s) }));
  const picks = {};
  for (const f of rated) (picks[f.pickerId] ??= []).push(f.average);
  const divisive = bestOf(rated, "spread");
  return {
    movies: rounds.length,
    best: bestOf(rated, "average"),
    worst: rated.length > 1 ? bestOf(rated, "average", -1) : null,
    divisive: divisive.spread > 0 ? divisive : null,
    picker: bestOf(Object.entries(picks).map(([id, a]) => ({ id, average: mean(a) })), "average"),
    generous: raters.length > 1 ? bestOf(raters, "average") : null,
    harshest: raters.length > 1 ? bestOf(raters, "average", -1) : null,
    guesser: top(Object.entries(guesses)),
    reviewer: top(Object.entries(wins)),
  };
}

// This person's own part of it.
function personal(state, rounds, uid, ctx) {
  const mine = rounds.filter((r) => onTime(r).includes(uid));
  if (!mine.length) return null;
  const favorite = [...mine].sort((a, b) => b.ratings[uid].stars - a.ratings[uid].stars)[0];
  return {
    rated: mine.length,
    average: mean(mine.map((r) => r.ratings[uid].stars)),
    favorite: { id: favorite.id, title: ctx.films[favorite.filmId]?.title, stars: favorite.ratings[uid].stars },
    wins: rounds.filter((r) => voteResult(r).winners.includes(uid)).length,
    twin: tasteTwins({ ...state, rounds }, uid).twin,
  };
}

// The "Wrapped" specials this person can open, newest first. One appears only when its time is completely
// over: a season once its raffle is drawn, a year once it has ended and its last week has been revealed.
export function wraps(state, uid, ctx) {
  const out = [];
  const add = (key, title, rounds, readyAt, extra = {}) => {
    const group = highlights(rounds, ctx);
    if (group) out.push({ key, title, readyAt, ...group, mine: personal(state, rounds, uid, ctx), ...extra });
  };
  for (const s of state.seasons.filter((x) => x.result)) {
    add(`season-${s.number}`, `Season ${s.number}`, revealed(state).filter((r) => r.season === s.number), s.result.at, { crowned: s.result.crowned });
  }
  const years = [...new Set(state.rounds.map((r) => r.id.slice(0, 4)))];
  for (const year of years.filter((y) => Number(y) < ctx.year)) {
    const all = state.rounds.filter((r) => r.id.startsWith(year) && r.filmId);
    if (all.length < ctx.s.wrappedMinMovies || all.some((r) => !r.done.reveal)) continue;
    add(`year-${year}`, year, all, Math.max(...all.map((r) => r.done.reveal)));
  }
  return out.sort((a, b) => b.readyAt - a.readyAt);
}

// How closely each other member's ratings match this person's, on movies both rated on time (3 or more).
// 100% = identical every time, 0% = opposite ends of the scale every time.
export function tasteTwins(state, uid) {
  const rounds = revealed(state);
  const matches = Object.values(state.members).filter((m) => m.id !== uid && m.active).map((m) => {
    const gaps = rounds.filter((r) => onTime(r).includes(uid) && onTime(r).includes(m.id)).map((r) => Math.abs(r.ratings[uid].stars - r.ratings[m.id].stars));
    return gaps.length >= 3 ? { id: m.id, percent: Math.round(100 - (mean(gaps) / 4.5) * 100), shared: gaps.length } : null;
  }).filter(Boolean).sort((a, b) => b.percent - a.percent || b.shared - a.shared);
  return { twin: matches[0] ?? null, opposite: matches.length > 1 ? matches.at(-1) : null };
}

// A badge counts as soon as it's certain. Only your own are ever shown to you, so nothing leaks.
export function badges(state, uid, s, films = {}) {
  // Finished weeks, plus one still open that you've already rated (until then it can't break your run).
  const counted = state.rounds.filter((r) => r.filmId && (r.done.scores || onTime(r).includes(uid)));
  const firstRated = (r, id) => r.ratings[id].firstAt ?? r.ratings[id].at; // changing a rating keeps your place
  let run = 0, longest = 0, first = 0, guessed = 0, rated = 0;
  for (const r of counted) {
    const mine = onTime(r).includes(uid);
    run = mine ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (!mine) continue;
    rated += 1;
    if (onTime(r).every((id) => firstRated(r, uid) <= firstRated(r, id))) first += 1;
    if (r.done.scores && guessHit(r, uid, s)) guessed += 1;
  }
  const wins = revealed(state).filter((r) => voteResult(r).winners.includes(uid)).length;
  const replies = state.rounds.flatMap((r) => Object.values(r.replies).flat()).filter((x) => x.by === uid).length;
  // None of these depend on the stars you give, so no badge is a reason to rate differently.
  const mine = counted.filter((r) => onTime(r).includes(uid)).map((r) => films[r.filmId] ?? {});
  const long = mine.filter((f) => f.runtime > 150).length;
  const decades = new Set(mine.filter((f) => f.year).map((f) => Math.floor(f.year / 10))).size;
  const genres = new Set(mine.flatMap((f) => f.genres ?? [])).size;
  const picks = state.rounds.filter((r) => r.filmId && r.pickerId === uid);
  const pleased = picks.filter((r) => r.pickedBy !== "app" && r.done.scores && groupScore(r).average >= 4).length;
  const golden = picks.filter((r) => r.pickedBy === "ticket").length;
  const results = (state.seasons ?? []).map((x) => x.result).filter(Boolean);
  const raffles = results.filter((x) => x.raffleWinner === uid).length;
  const crowns = results.filter((x) => x.crowned.includes(uid)).length;

  const badge = (icon, label, hint, have, need, tier) => ({ icon, label, hint, tier, got: have >= need, have: Math.min(have, need), need });
  // Century club climbs: bronze at 10, silver at 25, gold at 50, diamond at 100. `need` is always the next step.
  const steps = [[10, "bronze"], [25, "silver"], [50, "gold"], [100, "diamond"]];
  const reached = steps.filter(([n]) => rated >= n);
  const next = (steps[reached.length] ?? steps.at(-1))[0];
  const century = { step: true, icon: "🎞️", label: "Century club", hint: `Rate ${next} movies`, tier: reached.at(-1)?.[1] ?? "bronze", got: reached.length > 0, have: Math.min(rated, next), need: next };
  return [
    badge("🎬", "Opening night", "Rate your first movie", rated, 1, "bronze"),
    badge("🔥", "On a roll", "Rate 5 movies in a row", longest, 5, "silver"),
    badge("💯", "Never miss", "Rate 13 movies in a row", longest, 13, "gold"),
    century,
    badge("⏱️", "Marathoner", "Rate a movie over 2½ hours", long, 1, "bronze"),
    badge("🕰️", "Time traveler", "Rate movies from 4 decades", decades, 4, "silver"),
    badge("🧭", "Genre explorer", "Rate 8 different genres", genres, 8, "silver"),
    badge("🐦", "Early bird", "Be first to rate, 3 times", first, 3, "silver"),
    badge("🎯", "Mind reader", "Closest guess 3 times", guessed, 3, "silver"),
    badge("👏", "Crowd pleaser", "Your pick averages 4 stars", pleased, 1, "silver"),
    badge("✨", "Golden touch", "Pick with a Golden Ticket", golden, 1, "bronze"),
    badge("🏆", "Crowd favorite", "Win favorite review", wins, 1, "silver"),
    badge("✍️", "Critic", "Win favorite review 5 times", wins, 5, "gold"),
    badge("💬", "Chatterbox", "Reply to reviews 10 times", replies, 10, "bronze"),
    badge("🦆", "Lucky ducky", "Win the raffle", raffles, 1, "gold"),
    badge("👑", "Royalty", "Win the season crown", crowns, 1, "gold"),
  ];
}

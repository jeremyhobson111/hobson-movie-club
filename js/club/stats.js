// The fun numbers: season recap, taste twins, badges and year-end awards. Pure, and everything is worked out
// from what is already public (revealed weeks, or scores that are out), so nothing here can leak a secret.
import { onTime, guessHit, voteResult } from "./scoring.js";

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

export function recap(state, number, ctx) {
  const rounds = revealed(state).filter((r) => r.season === number);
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
  const divisive = bestOf(rated, "spread");
  return {
    best: bestOf(rated, "average"),
    worst: rated.length > 1 ? bestOf(rated, "average", -1) : null,
    divisive: divisive.spread > 0 ? divisive : null,
    generous: raters.length > 1 ? bestOf(raters, "average") : null,
    harshest: raters.length > 1 ? bestOf(raters, "average", -1) : null,
    guesser: top(Object.entries(guesses)),
    reviewer: top(Object.entries(wins)),
  };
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

export function badges(state, uid, s) {
  const scored = state.rounds.filter((r) => r.done.scores && r.filmId);
  let run = 0, longest = 0, first = 0, guessed = 0, rated = 0;
  for (const r of scored) {
    const mine = onTime(r).includes(uid);
    run = mine ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (!mine) continue;
    rated += 1;
    if (onTime(r).every((id) => r.ratings[uid].at <= r.ratings[id].at)) first += 1;
    if (guessHit(r, uid, s)) guessed += 1;
  }
  const wins = revealed(state).filter((r) => voteResult(r).winners.includes(uid)).length;
  const replies = revealed(state).flatMap((r) => Object.values(r.replies).flat()).filter((x) => x.by === uid).length;
  const badge = (icon, label, hint, have, need) => ({ icon, label, hint, got: have >= need, have: Math.min(have, need), need });
  return [
    badge("🎬", "Opening night", "Rate your first movie", rated, 1),
    badge("🔥", "On a roll", "Rate 5 movies in a row", longest, 5),
    badge("💯", "Never miss", "Rate 13 movies in a row", longest, 13),
    badge("🐦", "Early bird", "Be first to rate, 3 times", first, 3),
    badge("🎯", "Mind reader", "Closest guess 3 times", guessed, 3),
    badge("🏆", "Crowd favorite", "Win favorite review", wins, 1),
    badge("✍️", "Critic", "Win favorite review 5 times", wins, 5),
    badge("💬", "Chatterbox", "Reply to reviews 10 times", replies, 10),
  ];
}

// One set of awards per calendar year, newest first. A year is "final" once it's over.
export function awards(state, ctx) {
  const byYear = {};
  for (const r of revealed(state)) (byYear[r.id.slice(0, 4)] ??= []).push(r);
  return Object.entries(byYear).sort(([a], [b]) => b - a).map(([year, rounds]) => {
    const rated = films(rounds, ctx);
    if (rated.length < 2) return null;
    const picks = {};
    for (const f of rated) (picks[f.pickerId] ??= []).push(f.average);
    const pickers = Object.entries(picks).map(([id, a]) => ({ id, average: mean(a) }));
    const divisive = bestOf(rated, "spread");
    return {
      year: Number(year), final: Number(year) < ctx.year,
      best: bestOf(rated, "average"), razzie: bestOf(rated, "average", -1),
      divisive: divisive.spread > 0 ? divisive : null, picker: bestOf(pickers, "average"),
    };
  }).filter(Boolean);
}

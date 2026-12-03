// Points, votes and the raffle. Everything is worked out from the saved ratings and votes (never stored),
// so changing a point value recalculates fairly.

export const onTime = (r) => Object.keys(r.ratings).filter((id) => !r.ratings[id].late);

// People whose on-time review has words or a GIF: the ones in the running for favorite review.
export const contestEntries = (r) => onTime(r).filter((id) => r.ratings[id].text || r.ratings[id].gif);

export const canVote = (r, id) => Boolean(r.voting && r.ratings[id] && !r.ratings[id].late);

// The group's score. Late ratings never change it.
export function groupScore(r) {
  const stars = onTime(r).map((id) => r.ratings[id].stars);
  // Half stars count with the star they fill (3½ is in the 4 column).
  const breakdown = [1, 2, 3, 4, 5].map((n) => stars.filter((s) => Math.ceil(s) === n).length);
  return { count: stars.length, average: stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : null, breakdown };
}

// The closest guess (or guesses, if tied) to the group score. null if too few people rated for guesses to count.
export function closestGuess(r, s) {
  const { count, average } = groupScore(r);
  if (count < s.guessMinRaters) return null;
  // Rounded first, so two guesses the same distance away really do tie despite decimal math.
  const off = (id) => Math.round(Math.abs(r.ratings[id].guess - average) * 100);
  const guessers = onTime(r).filter((id) => r.ratings[id].guess !== null);
  if (!guessers.length) return null;
  const best = Math.min(...guessers.map(off));
  const ids = guessers.filter((id) => off(id) === best);
  return { ids, guess: r.ratings[ids[0]].guess, off: best / 100 };
}

// true/false = did this person have the closest guess; null = didn't guess, or guesses don't count this time.
export function guessHit(r, id, s) {
  const mine = r.ratings[id];
  const closest = closestGuess(r, s);
  if (!mine || mine.late || mine.guess === null || !closest) return null;
  return closest.ids.includes(id);
}

// What each winner of the favorite review gets: the win points split between them, rounded up
// (3 alone, 2 each for a two-way tie, 1 each for three or more).
export const winShare = (s, winners) => (winners ? Math.ceil(s.points.win / winners) : s.points.win);

export function voteResult(r) {
  const counts = {};
  for (const author of Object.values(r.votes)) counts[author] = (counts[author] ?? 0) + 1;
  const most = Math.max(0, ...Object.values(counts));
  return { counts, winners: most ? Object.keys(counts).filter((id) => counts[id] === most) : [] };
}

// One person's points for one round, only counting what has already been made public.
export function roundPoints(r, id, s) {
  const mine = r.ratings[id];
  const rated = Boolean(mine && !mine.late);
  const p = {
    rate: rated ? s.points.rate : 0,
    guess: r.done.scores && guessHit(r, id, s) ? s.points.guess : 0,
    vote: r.votes[id] ? s.points.vote : 0,
    win: 0,
  };
  const winners = r.done.reveal ? voteResult(r).winners : [];
  if (winners.includes(id)) p.win = winShare(s, winners.length);
  return { ...p, total: p.rate + p.guess + p.vote + p.win };
}

// Season totals, highest first: [{ id, points, rated, wins, qualified, rank }]. Equal points share a rank.
export function seasonTotals(state, number, s) {
  const season = state.seasons.find((x) => x.number === number);
  const rounds = state.rounds.filter((r) => r.season === number);
  const rows = Object.values(state.members)
    .filter((m) => m.active || rounds.some((r) => r.ratings[m.id]))
    .map(({ id }) => {
      const each = rounds.map((r) => roundPoints(r, id, s));
      const rated = each.filter((p) => p.rate > 0).length;
      const points = each.reduce((sum, p) => sum + p.total, 0);
      return { id, points, rated, wins: each.filter((p) => p.win > 0).length, qualified: rated >= season.minRatings };
    })
    .sort((a, b) => b.points - a.points || state.members[a.id].name.localeCompare(state.members[b.id].name));
  return rows.map((row) => ({ ...row, rank: rows.findIndex((x) => x.points === row.points) + 1 }));
}

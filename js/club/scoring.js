// Points, votes and the raffle. Everything is worked out from the saved ratings and votes (never stored),
// so changing a point value recalculates fairly.

export const onTime = (r) => Object.keys(r.ratings).filter((id) => !r.ratings[id].late);

// People whose on-time review has words or a GIF: the ones in the running for favorite review.
export const contestEntries = (r) => onTime(r).filter((id) => r.ratings[id].text || r.ratings[id].gif);

export const canVote = (r, id) => Boolean(r.voting && r.ratings[id] && !r.ratings[id].late);

// The group's score. Late ratings never change it.
export function groupScore(r) {
  const stars = onTime(r).map((id) => r.ratings[id].stars);
  const breakdown = [1, 2, 3, 4, 5].map((n) => stars.filter((s) => s === n).length);
  return { count: stars.length, average: stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : null, breakdown };
}

// null = didn't guess, or too few ratings for guesses to count.
export function guessHit(r, id, s) {
  const { count, average } = groupScore(r);
  const mine = r.ratings[id];
  if (!mine || mine.late || mine.guess === null || count < s.guessMinRaters) return null;
  // Rounded first, so 0.3 away means 0.3 away despite decimal math.
  return Math.round(Math.abs(mine.guess - average) * 100) / 100 <= s.guessWithin;
}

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
    win: r.done.reveal && voteResult(r).winners.includes(id) ? s.points.win : 0,
  };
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

// What one person is allowed to see right now. The screens only ever get this, never the whole club, so
// hidden ratings, anonymous authors and a picker's private draw can't leak. tests/club-view.test.mjs checks that.
import { byId, labelOf } from "./categories.js";
import { groupScore, guessHit, closestGuess, voteResult, contestEntries, canVote, seasonTotals, roundPoints, onTime } from "./scoring.js";
import { keptChoices, nextOpenAt, REACTIONS } from "./engine.js";
import { usedFilms } from "./draw.js";
import { HOUR } from "./time.js";
import { recap, tasteTwins, badges, awards } from "./stats.js";

const showChoice = (c) => {
  if (!c) return null;
  const cat = byId[c.cat];
  return { label: labelOf(c), icon: cat.icon, hint: cat.hint, kind: c.person ? cat.label : null };
};

function reactionsOf(r, entry, uid) {
  const all = r.reactions[entry] ?? {};
  return REACTIONS.map((emoji) => {
    const who = Object.keys(all).filter((m) => all[m] === emoji);
    return { emoji, who, mine: who.includes(uid) };
  });
}

const stageOf = (r) => (!r.filmId ? "picking" : !r.done.scores ? "watching" : !r.done.reveal ? "voting" : "done");

function roundView(state, r, uid, ctx) {
  const stage = stageOf(r);
  const film = (id) => ctx.films[id] ?? null;
  const mine = r.ratings[uid];
  const v = {
    id: r.id, number: r.number, season: r.season, pickerId: r.pickerId, stage, times: r.times,
    film: film(r.filmId), pickedBy: r.pickedBy, category: showChoice(r.choice),
    plex: r.plex ? { status: r.plex.status } : null,
    ratedIds: onTime(r), // who has rated, never what they said
    mine: mine ? { stars: mine.stars, guess: mine.guess, text: mine.text, gif: mine.gif, late: mine.late } : null,
    canRate: Boolean(r.filmId) && (!r.done.scores || !mine || mine.late),
    lateNow: Boolean(r.done.scores),
    points: roundPoints(r, uid, ctx.s),
  };

  if (stage === "picking") {
    if (r.pickerId === uid) {
      const { draw } = r;
      v.draw = {
        pairs: draw.pairs.map((pair) => pair.map(showChoice)), choices: [...draw.choices], swapped: draw.swapped,
        offers: draw.offers?.map((o) => ({ category: showChoice(o.choice), film: film(o.filmId) })) ?? null,
      };
    }
    return v;
  }

  // Once the pick is in, everyone sees what got passed over.
  if (r.draw.offers) v.passedOver = r.draw.offers.filter((o) => o.filmId !== r.filmId).map((o) => ({ category: showChoice(o.choice), film: film(o.filmId) }));
  if (r.draw.choices.length === r.draw.pairs.length) {
    const kept = new Set(keptChoices(r.draw));
    v.categoriesLeftOut = r.draw.pairs.flat().filter((c) => !kept.has(c)).map((c) => showChoice(c));
  }
  if (stage === "watching") return v;

  v.score = groupScore(r);
  v.guessHit = guessHit(r, uid, ctx.s);
  const closest = closestGuess(r, ctx.s);
  v.closest = closest && { guess: closest.guess, off: closest.off, count: closest.ids.length };
  v.voting = r.voting;

  if (stage === "voting") {
    v.canVote = canVote(r, uid);
    v.myVote = r.votes[uid] ? r.ratings[r.votes[uid]].entry : null;
    v.votesIn = Object.keys(r.votes).length;
    v.votersTotal = r.voting ? onTime(r).length : 0;
    // Ordered by the random id, so the order says nothing about who wrote what. No stars either: those wait for Friday.
    // Reactions show counts only, and the author's own replies are unsigned, so neither gives the author away.
    v.entries = contestEntries(r).map((id) => ({
      entry: r.ratings[id].entry, text: r.ratings[id].text, gif: r.ratings[id].gif, mine: id === uid,
      reactions: reactionsOf(r, r.ratings[id].entry, uid).map(({ emoji, who, mine }) => ({ emoji, count: who.length, mine })),
      replies: (r.replies[r.ratings[id].entry] ?? []).map((y) => ({ id: y.id, text: y.text, at: y.at, by: y.by === id ? null : y.by })),
    }))
      .sort((a, b) => (a.entry < b.entry ? -1 : 1));
    return v;
  }

  const { counts, winners } = voteResult(r);
  v.winners = winners;
  v.posts = Object.entries(r.ratings).map(([id, x]) => ({
    entry: x.entry, author: id, stars: x.stars, guess: x.guess, guessHit: guessHit(r, id, ctx.s), text: x.text, gif: x.gif, late: x.late,
    votes: counts[id] ?? 0, won: winners.includes(id),
    reactions: reactionsOf(r, x.entry, uid).map(({ emoji, who, mine }) => ({ emoji, who, count: who.length, mine })),
    replies: (r.replies[x.entry] ?? []).map((y) => ({ ...y })),
  })).sort((a, b) => b.votes - a.votes || a.late - b.late || b.stars - a.stars);
  return v;
}

// The single most useful thing this person can do now comes first.
function todos(v) {
  const list = [];
  const current = v.rounds[0];
  if (current?.draw) list.push({ kind: "pick", route: "pick", roundId: current.id, by: current.times.autoPick });
  for (const r of v.rounds) {
    if (r.stage === "voting" && r.canVote && !r.myVote) list.push({ kind: "vote", route: `movie/${r.id}`, roundId: r.id, by: r.times.reveal });
  }
  if (current?.stage === "watching" && !current.mine) list.push({ kind: "rate", route: `rate/${current.id}`, roundId: current.id, by: current.times.scores });
  return list;
}

function raffleFacts(totals, season, me, roundsLeft) {
  const entrants = totals.filter((t) => t.qualified && t.points > 0);
  const pot = entrants.reduce((sum, t) => sum + t.points, 0);
  const needed = Math.max(0, season.minRatings - me.rated);
  return { needed, canStillQualify: needed <= roundsLeft, odds: me.qualified && pot ? me.points / pot : null };
}

export function viewFor(state, uid, ctx) {
  const me = state.members[uid];
  const season = state.seasons.at(-1);
  const inSeason = state.rounds.filter((r) => r.season === season.number);
  const totals = seasonTotals(state, season.number, ctx.s);
  const mine = totals.find((t) => t.id === uid);
  // Movies this person can still rate on time, counting turns that haven't come up yet.
  const openNow = inSeason.filter((r) => !r.done.scores && !r.ratings[uid]).length;
  const roundsLeft = openNow + season.order.length - inSeason.length;
  // The last finished season, whose winners wear the crown.
  const finished = state.seasons.filter((s) => s.result);
  // A new season starts on a Monday, but the last one isn't settled until that Friday. Keep showing it until then.
  const closing = state.seasons.find((s) => !s.result && s !== season);
  const nextOpen = nextOpenAt(state, ctx);

  const v = {
    now: ctx.now, timeZone: ctx.s.timeZone, rules: { points: ctx.s.points, guessMinRaters: ctx.s.guessMinRaters },
    me: { id: uid, name: me.name, isAdmin: me.isAdmin, alerts: me.alerts, favorites: me.favorites.map((id) => ctx.films[id]).filter(Boolean), tickets: state.tickets[uid] ?? 0 },
    members: Object.fromEntries(Object.values(state.members).map((m) => [m.id, { id: m.id, name: m.name, crown: finished.at(-1)?.result.crowned.includes(m.id) ?? false, active: m.active }])),
    season: { number: season.number, total: season.order.length, played: inSeason.length, minRatings: season.minRatings },
    rounds: [...state.rounds].reverse().map((r) => roundView(state, r, uid, ctx)),
    // Who picks after this week, with the Monday each turn starts.
    upcoming: season.order.slice(inSeason.length).map((id, i) => ({ id, at: nextOpen + i * 7 * 24 * HOUR })),
    standings: totals,
    closing: closing ? { number: closing.number, minRatings: closing.minRatings, standings: seasonTotals(state, closing.number, ctx.s), endsAt: state.rounds.findLast((r) => r.season === closing.number).times.reveal } : null,
    stats: {
      ...mine, roundsLeft, ...raffleFacts(totals, season, mine, roundsLeft),
      history: inSeason.filter((r) => r.filmId).reverse().map((r) => ({ id: r.id, title: ctx.films[r.filmId]?.title, ...roundPoints(r, uid, ctx.s), late: Boolean(r.ratings[uid]?.late), open: !r.done.reveal })),
    },
    hallOfFame: finished.map((s) => ({ number: s.number, ...s.result, recap: recap(state, s.number, ctx) })).reverse(),
    twins: tasteTwins(state, uid),
    badges: badges(state, uid, ctx.s),
    awards: awards(state, ctx),
    inbox: [...(state.inbox[uid] ?? [])].reverse().slice(0, 50),
    unread: (state.inbox[uid] ?? []).filter((n) => !n.read).length,
    messages: (state.threads[uid] ?? []).map((m) => ({ ...m })),
  };
  v.todos = todos(v);
  if (v.me.tickets && v.rounds[0]?.draw) v.usedFilmIds = [...usedFilms(state)];
  if (me.isAdmin) {
    v.admin = {
      threads: Object.entries(state.threads).filter(([id]) => id !== uid)
        .map(([id, list]) => ({ id, unread: list.filter((m) => !m.fromAdmin && !m.seen).length, messages: list.map((m) => ({ ...m })) }))
        .sort((a, b) => b.messages.at(-1).at - a.messages.at(-1).at),
      plex: state.rounds.filter((r) => r.plex && !r.done.reveal).map((r) => ({ roundId: r.id, title: ctx.films[r.filmId]?.title, ...r.plex })).reverse(),
    };
  }
  return v;
}

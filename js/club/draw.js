// The category draw and the movie draw. Pure: all randomness comes from ctx.rng, and nothing is saved here.
// ctx: { s: settings, rng, films: { id: film }, year }
import { CATEGORIES, PEOPLE, byId } from "./categories.js";

export const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];

export function pickWeighted(list, weightOf, rng) {
  let at = rng() * list.reduce((sum, x) => sum + weightOf(x), 0);
  for (const x of list) { at -= weightOf(x); if (at < 0) return x; }
  return list[list.length - 1];
}

export function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Movies the club has already had. These never come back, not even with a Golden Ticket.
export const usedFilms = (state) => new Set(state.rounds.map((r) => r.filmId).filter(Boolean));

// Everyone else's favorites, minus any the picker also listed.
export function favoritesFor(state, pickerId) {
  const mine = new Set(state.members[pickerId]?.favorites ?? []);
  const others = Object.values(state.members).filter((m) => m.id !== pickerId && m.active).flatMap((m) => m.favorites);
  return new Set(others.filter((id) => !mine.has(id)));
}

// Released long enough ago to be found and watched at home. Newer rows carry their dates: `released` and
// `home` (first digital or disc release), both in ms. Rows from before those existed use the year.
export function watchable(f, ctx) {
  const day = 24 * 3600e3;
  if (f.released != null) {
    if (ctx.now - f.released < ctx.s.draw.minAgeDays * day) return false;
    return ctx.now - f.released >= 548 * day || (f.home != null && f.home <= ctx.now);
  }
  return f.year < ctx.year;
}

// Movies a category (or person) could offer this picker. `skip` = movies already on the table.
export function filmsFor(state, pickerId, choice, ctx, skip = new Set()) {
  const cat = byId[choice.cat];
  const used = usedFilms(state);
  const facts = { s: ctx.s, year: ctx.year, favorites: favoritesFor(state, pickerId) };
  const floor = ctx.s.draw.scoreFloor;
  return Object.values(ctx.films).filter((f) =>
    !used.has(f.id) && !skip.has(f.id) && watchable(f, ctx)
    && (cat.sequels || !f.tags.includes("sequel"))
    && (cat.noFloor || f.critic >= floor || f.audience >= floor)
    && (cat.field ? f[cat.field].includes(choice.person) : cat.fits(f, facts)));
}

// Ten different categories as five A/B pairs: [[{ cat, person? }, { cat, person? }], ...]
export function drawPairs(state, pickerId, ctx) {
  const d = ctx.s.draw;
  // A chosen category rests for a few rounds. For actors and directors, only that person's name rests.
  const recent = state.rounds.filter((r) => r.filmId).slice(-d.restRounds).map((r) => r.choice).filter(Boolean);
  const resting = new Set(recent.filter((c) => !c.person).map((c) => c.cat));
  const restingPeople = new Set(recent.map((c) => c.person).filter(Boolean));

  // The more rounds since a category was last offered, the likelier it gets.
  const offered = state.rounds.filter((r) => r.draw).map((r) => new Set(r.draw.pairs.flat().map((c) => c.cat)));
  const missed = (id) => offered.length - 1 - offered.findLastIndex((set) => set.has(id));
  const weight = (c) => (d.categoryWeights[c.id] ?? d.weights[c.group]) * (1 + d.boost * missed(c.id));

  const options = new Map(); // category id -> the people it could show (or null)
  for (const c of CATEGORIES) {
    if (c.field) {
      const people = PEOPLE[c.id].filter((person) => !restingPeople.has(person)
        && filmsFor(state, pickerId, { cat: c.id, person }, ctx).length >= d.minPersonFilms);
      if (people.length) options.set(c.id, people);
    } else if (!resting.has(c.id) && filmsFor(state, pickerId, { cat: c.id }, ctx).length >= (c.small ? 1 : d.minFilms)) {
      options.set(c.id, null);
    }
  }

  const chosen = [];
  const counts = {};
  let pool = CATEGORIES.filter((c) => options.has(c.id));
  while (chosen.length < d.pairs * 2) {
    pool = pool.filter((c) => (counts[c.group] ?? 0) < d.limits[c.group]);
    if (!pool.length) throw new Error("There aren’t enough movies left to fill a draw.");
    const c = pickWeighted(pool, weight, ctx.rng);
    pool = pool.filter((x) => x !== c);
    counts[c.group] = (counts[c.group] ?? 0) + 1;
    chosen.push(c.field ? { cat: c.id, person: pickOne(options.get(c.id), ctx.rng) } : { cat: c.id });
  }
  const mixed = shuffle(chosen, ctx.rng);
  return Array.from({ length: d.pairs }, (_, i) => [mixed[2 * i], mixed[2 * i + 1]]);
}

// One movie for a category. If it has run dry, fall back to anything at all.
export function drawOffer(state, pickerId, choice, ctx, taken) {
  for (const c of [choice, { cat: "surprise" }]) {
    const films = filmsFor(state, pickerId, c, ctx, taken);
    if (films.length) return { choice: c, filmId: pickOne(films, ctx.rng).id };
  }
  throw new Error("There aren’t enough movies left to fill a draw.");
}

// A different movie for each kept category. Categories with the fewest movies go first so they don't run dry.
export function drawOffers(state, pickerId, choices, ctx) {
  const taken = new Set();
  const offers = new Array(choices.length);
  const order = choices.map((c, i) => [i, filmsFor(state, pickerId, c, ctx).length]).sort((a, b) => a[1] - b[1]);
  for (const [i] of order) {
    offers[i] = drawOffer(state, pickerId, choices[i], ctx, taken);
    taken.add(offers[i].filmId);
  }
  return offers;
}

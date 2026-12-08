// This Week (the home screen) and Movies (everything the club has had).
import { h } from "../../dom.js";
import { p, h2, h3, section, go, back, poster, metaLine, plexLine, catChip, scores, when, left, dateOf, nameOf, withCrown, avatar, plural, sayStars, plexButton, outside, split } from "./parts.js";

// What to do next, in plain words: one main action, with anything else listed under it.
const TODO = {
  pick: (v, t) => ["It’s your turn to pick!", `Choose this week’s movie by ${when(v, t.by)}, or the app will pick for you.`, "Start picking"],
  rate: (v, t, r) => ["Watch and rate", `Rate ${r.film.title} by ${when(v, t.by)} to earn your points. ${cap(left(v, t.by))}.`, "I’ve watched it: rate it"],
  vote: (v, t, r) => ["Vote for a favorite review", `Who wrote the best review of ${r.film.title}? Vote by ${when(v, t.by)}.`, "Read and vote"],
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function nextStep(v) {
  if (!v.todos.length) {
    const current = v.rounds[0];
    const line = current.stage === "picking" ? `We’re waiting for ${nameOf(v, current.pickerId)} to pick the movie. You’ll get a message when it’s in.`
      : current.stage === "watching" ? `The group score comes out ${when(v, current.times.scores)}.` : `A new movie week starts ${when(v, v.upcoming[0]?.at ?? current.times.open)}.`;
    return h("section", { className: "next-step done" }, h("small", { textContent: "Your next step" }), h("h3", { textContent: "You’re all caught up ✓" }), p(line));
  }
  const [first, ...rest] = v.todos;
  const say = (t) => TODO[t.kind](v, t, v.rounds.find((r) => r.id === t.roundId));
  const [title, line, label] = say(first);
  return h("section", { className: "next-step" },
    h("small", { textContent: "Your next step" }), h("h3", { textContent: title }), p(line), go(label, first.route),
    rest.map((t) => h("p", { className: "also" }, "Also: ", go(say(t)[0], t.route, ""))));
}

function movieHero(app, v, r) {
  if (r.stage === "picking") {
    return h("section", { className: "hero" }, h("small", { className: "eyebrow", textContent: "This week’s movie" }),
      h("div", { className: "mystery", ariaHidden: "true" }, h("span", { textContent: "?" })),
      h("h3", { className: "film-title", textContent: "Coming soon" }),
      p(`${nameOf(v, r.pickerId)} ${r.pickerId === v.me.id ? "have" : "has"} until ${when(v, r.times.autoPick)} to choose.`, "muted"));
  }
  const by = r.pickedBy === "app" ? `The app picked for ${nameOf(v, r.pickerId).replace("You", "you")}` : `Picked by ${nameOf(v, r.pickerId).replace("You", "you")}${r.pickedBy === "ticket" ? " with a Golden Ticket 🎫" : ""}`;
  return h("section", { className: "hero" },
    h("small", { className: "eyebrow", textContent: "This week’s movie" }),
    h("a", { className: "poster-link", href: `#/movie/${r.id}`, ariaLabel: `About ${r.film.title}` }, poster(r.film, "big")),
    h("h3", { className: "film-title", textContent: r.film.title }),
    p(metaLine(r.film), "muted"), h("p", {}, catChip(r.category)), p(by, "muted"), plexLine(r),
    h("div", { className: "stack" },
      r.plex?.status === "available" ? plexButton(app.info.plex?.(r.film), r.film.title) : null,
      r.stage === "watching" && !r.mine && v.todos[0]?.kind !== "rate" ? go("I’ve watched it: rate it", `rate/${r.id}`) : null,
      go("About this movie", `movie/${r.id}`, "btn ghost"),
      r.mine && r.stage === "watching" ? go("Change my rating", `rate/${r.id}`, "btn ghost") : null));
}

// The club week as a simple path, with "you are here" marked.
function weekPath(v, r) {
  const steps = [
    ["Pick", r.times.open, Boolean(r.film)],
    ["Watch & rate", r.times.scores, r.stage === "voting" || r.stage === "done"],
    ["Vote", r.times.reveal, r.stage === "done"],
    ["Big reveal", r.times.reveal, r.stage === "done"],
  ];
  const here = steps.findIndex((s) => !s[2]);
  const label = ["Sunday night, or by Tuesday night", `Until ${when(v, r.times.scores)}`, `Sunday night to ${when(v, r.times.reveal)}`, when(v, r.times.reveal)];
  return section(h3("How this movie’s week goes"), h("ol", { className: "path" }, steps.map(([name, , done], i) =>
    h("li", { className: done ? "done" : i === here ? "here" : "" },
      h("b", { textContent: name }), h("span", { textContent: i === here ? `${label[i]} (we’re here)` : label[i] })))));
}

export function lastWeekCard(v, r) {
  const line = r.stage === "voting"
    ? (r.voting ? (r.myVote ? `Your vote is in. Names are revealed ${when(v, r.times.reveal)}.` : `Reviews are in. Names are revealed ${when(v, r.times.reveal)}.`) : `See who gave what on ${when(v, r.times.reveal)}.`)
    : r.winners.length ? `🏆 Favorite review: ${r.winners.map((id) => nameOf(v, id)).join(" and ")}` : "See what everyone said.";
  return section(h3("Last week"), h("a", { className: "row-link", href: `#/movie/${r.id}` },
    poster(r.film, "small"),
    h("span", { className: "grow" }, h("b", { textContent: r.film.title }), h("span", { className: "muted", textContent: line })),
    r.score?.count ? h("span", { className: "mini-score", textContent: r.score.average.toFixed(1) }) : null));
}

// Shown until someone has all three: favorites are what others get offered as a Family Favorite.
function favoritesReminder(v) {
  const have = v.me.favorites.length;
  if (have >= 3) return null;
  return h("a", { className: "nudge", href: "#/profile" }, h("b", { textContent: "Add your top 3 favorite movies" }),
    h("span", { textContent: `You have ${have} of 3. The family may be offered them to watch.` }),
    h("span", { className: "gold", textContent: "Add them in Profile ›" }));
}

export function home(app) {
  const { v } = app;
  const [current, previous] = v.rounds;
  const rated = new Set(current.ratedIds);
  const active = Object.values(v.members).filter((m) => m.active);
  const myTurn = v.upcoming.find((u) => u.id === v.me.id);
  // A new Wrapped gets a spot at the top for two weeks.
  const fresh = v.wraps.find((w) => v.now - w.readyAt < 14 * 24 * 3600e3);
  return [
    h2("This Week"),
    favoritesReminder(v),
    fresh ? h("a", { className: "wrap-banner", href: `#/wrapped/${fresh.key}` }, h("b", { textContent: `✨ ${fresh.title} Wrapped is here` }), h("span", { textContent: "Tap to play" })) : null,
    nextStep(v),
    split([movieHero(app, v, current)], [
      previous ? lastWeekCard(v, previous) : null,
      current.film ? section(h3(`Who’s rated it: ${rated.size} of ${active.length}`),
        h("ul", { className: "people" }, active.map((m) => h("li", { className: rated.has(m.id) ? "yes" : "", ariaLabel: `${nameOf(v, m.id)}: ${rated.has(m.id) ? "rated" : "not yet"}` },
          avatar(v, m.id), h("span", { textContent: nameOf(v, m.id) })))),
        p("Ratings stay secret until Sunday night.", "hint")) : null,
      weekPath(v, current),
      section(h3("Who picks next"),
        v.upcoming.length ? h("ol", { className: "plain" }, v.upcoming.slice(0, 3).map((u) => h("li", { className: "person-row" }, avatar(v, u.id), h("span", { className: "grow", textContent: withCrown(v, u.id) }), h("span", { className: "muted", textContent: dateOf(v, u.at) }))))
          : p("This is the last pick of the season. The next order is drawn when the new season starts."),
        myTurn ? p(`Your turn starts ${dateOf(v, myTurn.at)}.`, "muted") : null),
    ]),
  ];
}

export function movies({ v }) {
  const shown = v.rounds.filter((r) => r.film);
  const note = (r) => {
    if (r.stage === "watching") return r.mine ? "This week · You’ve rated it ✓" : `This week · Rate it by ${when(v, r.times.scores)}`;
    if (!r.mine) return "Not rated yet. It’s never too late to add a review";
    return `You gave it ${sayStars(r.mine.stars)}${r.mine.late ? " (late)" : ""}${r.stage === "voting" ? " · Voting is open" : ""}`;
  };
  const row = (r) => h("a", { className: "row-link", href: `#/movie/${r.id}` },
    poster(r.film, "small"),
    h("span", { className: "grow" }, h("b", { textContent: r.film.title }),
      h("span", { className: "muted", textContent: `${dateOf(v, r.times.open)} · ${nameOf(v, r.pickerId)}` }),
      h("span", { className: r.mine ? "muted" : "gold", textContent: note(r) })),
    r.score?.count ? h("span", { className: "mini-score", textContent: r.score.average.toFixed(1) }) : null);
  const missed = shown.filter((r) => !r.mine && r.lateNow);
  return [
    h2("Movies"),
    p("Every movie we’ve had. Tap one to see its score, read reviews, or add yours.", "center"),
    shown.length ? go("🖼️ Poster wall", "wall", "btn ghost") : null,
    missed.length ? section(h3(`Still to review (${missed.length})`), missed.map(row)) : null,
    section(h3(missed.length ? "Everything else" : "All movies"), shown.filter((r) => !missed.includes(r)).map(row)),
    shown.length ? null : p("The first movie hasn’t been picked yet."),
  ];
}

// Every movie the club has had, as a wall of posters.
export function wall({ v }) {
  const shown = v.rounds.filter((r) => r.film);
  return [
    back("Movies", "movies"), h2("Poster wall"),
    p(`${plural(shown.length, "movie")} so far.`, "center muted"),
    h("div", { className: "wall" }, shown.map((r) => h("a", { href: `#/movie/${r.id}`, ariaLabel: r.film.title },
      poster(r.film, "medium"), h("span", { className: "muted", textContent: r.score?.count ? `★ ${r.score.average.toFixed(1)}` : "This week" })))),
  ];
}

// The "about" part of a movie, used on its page and when choosing.
export function filmFacts(film, info) {
  return [
    film.story || info?.overview ? p(film.story ?? info.overview) : null,
    scores(film),
    film.directors?.length ? h("p", {}, h("span", { className: "muted", textContent: "Directed by " }), film.directors.join(", ")) : null,
    film.actors?.length ? h("p", {}, h("span", { className: "muted", textContent: "Starring " }), (info?.cast?.map((c) => c.name) ?? film.actors).slice(0, 5).join(", ")) : null,
    info?.trailerUrl ? outside("▶ Watch the trailer", info.trailerUrl) : null,
  ];
}

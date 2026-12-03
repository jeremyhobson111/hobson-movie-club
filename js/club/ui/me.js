// Standings, My Stats, Profile, and the end-of-season winners.
import { h } from "../../dom.js";
import { p, h2, h3, section, button, go, back, avatar, withCrown, nameOf, plural, dateOf, when, poster, metaLine, local, icon } from "./parts.js";
import { filmSearch } from "./pick.js";
import { raffleReveal } from "./fx.js";

const names = (v, ids) => ids.map((id) => nameOf(v, id)).join(" and ");

function board(v, rows, minRatings) {
  return h("ol", { className: "plain board" }, rows.map((t) => h("li", { className: `person-row ${t.id === v.me.id ? "me" : ""}` },
    h("span", { className: "rank", textContent: t.points ? t.rank : "–" }), avatar(v, t.id),
    h("span", { className: "grow" }, h("b", { textContent: withCrown(v, t.id) }),
      h("span", { className: t.qualified ? "gold" : "muted", textContent: t.qualified ? "✓ In the raffle" : `${t.rated} of ${minRatings} movies for the raffle` })),
    h("span", { className: "points" }, h("b", { textContent: t.points }), h("small", { textContent: t.points === 1 ? "point" : "points" })))));
}

// A movie award line: tap it to open the movie.
const award = (v, label, f) => (f ? h("a", { className: "row-link", href: `#/movie/${f.id}` },
  h("span", { className: "grow" }, h("b", { textContent: label }), h("span", { className: "muted", textContent: `${f.title} · picked by ${nameOf(v, f.pickerId)}` })),
  h("span", { className: "mini-score", textContent: f.average.toFixed(1) })) : null);
const person = (v, label, ids, line) => h("div", { className: "person-row" }, avatar(v, ids[0]),
  h("span", { className: "grow" }, h("b", { textContent: label }), h("span", { className: "muted", textContent: `${names(v, ids)}, ${line}` })));

function twinSection(v) {
  const { twin, opposite } = v.twins;
  return section(h3("👯 Taste twins"), twin
    ? [person(v, "Your taste twin", [twin.id], `you agree ${twin.percent}% (${twin.shared} movies)`),
      opposite ? person(v, "Your opposite", [opposite.id], `you agree ${opposite.percent}%`) : null]
    : p("Rate a few more movies and we’ll find who has your taste.", "muted"));
}

function badgeSection(v) {
  const got = v.badges.filter((b) => b.got).length;
  return section(h3(`🎖️ Badges (${got} of ${v.badges.length})`), h("ul", { className: "badges" }, v.badges.map((b) => h("li", { className: b.got ? "got" : "" },
    h("span", { className: "badge-icon", ariaHidden: "true", textContent: b.icon }), h("b", { textContent: b.label }),
    h("span", { textContent: b.got ? "Earned ✓" : b.need > 1 ? `${b.hint} (${b.have} of ${b.need})` : b.hint })))));
}

function recapSection(v, r) {
  if (!r) return null;
  const rater = (label, x) => (x ? person(v, label, [x.id], `average ${x.average.toFixed(1)} stars`) : null);
  return section(h3("🎞️ Season recap"),
    award(v, "🥇 Best movie", r.best), award(v, "🍅 Lowest score", r.worst), award(v, "⚔️ Most divisive", r.divisive),
    rater("😊 Most generous", r.generous), rater("🧐 Toughest critic", r.harshest),
    r.guesser ? person(v, "🎯 Best guesser", r.guesser.ids, `${plural(r.guesser.n, "closest guess", "closest guesses")}`) : null,
    r.reviewer ? person(v, "🏆 Most review wins", r.reviewer.ids, plural(r.reviewer.n, "win")) : null);
}

export function standings({ v }) {
  const { season, closing } = v;
  return [
    h2("Standings"),
    closing ? section(h3(`Season ${closing.number}: the finish!`), p(`The last votes are being counted. The winners and the raffle are revealed ${when(v, closing.endsAt)}.`), board(v, closing.standings, closing.minRatings)) : null,
    p(`Season ${season.number} · Movie ${season.played} of ${season.total}`, "center muted"),
    section(board(v, v.standings, season.minRatings),
    p("Guess and favorite-review points show up after each reveal.", "hint")),
    section(h3("What are we playing for?"),
      p("🎫 Every point is a raffle ticket. One winner gets the Golden Ticket and can pick any movie on a future turn."),
      p("👑 The most points wins the crown for the next season."), go("How points work", "help", "btn ghost")),
    v.awards.map((a) => section(h3(a.final ? `🏆 ${a.year} awards` : `🏆 ${a.year} awards so far`),
      award(v, "🥇 Best pick", a.best), award(v, "🍅 Razzie (lowest score)", a.razzie), award(v, "⚔️ Most divisive", a.divisive),
      a.picker ? h("div", { className: "person-row" }, avatar(v, a.picker.id), h("span", { className: "grow" }, h("b", { textContent: "🎩 Best picker" }), h("span", { className: "muted", textContent: `${nameOf(v, a.picker.id)}, picks average ${a.picker.average.toFixed(1)}` }))) : null)),
    section(h3("Hall of Fame"), v.hallOfFame.length
      ? v.hallOfFame.map((s) => h("a", { className: "row-link", href: `#/season/${s.number}` }, h("span", { className: "grow" }, h("b", { textContent: `Season ${s.number}` }),
        h("span", { className: "muted", textContent: `👑 ${s.crowned.length ? names(v, s.crowned) : "No one"}   🎫 ${s.raffleWinner ? nameOf(v, s.raffleWinner) : "No one"}` }))))
      : p("The first winners will be listed here at the end of the season.", "muted")),
  ];
}

export function stats({ v }) {
  const s = v.stats;
  const { closing } = v;
  const oldMe = closing?.standings.find((t) => t.id === v.me.id);
  const min = v.season.minRatings;
  const raffle = s.qualified ? "🎉 You’re in the raffle!"
    : s.canStillQualify ? `Rate ${plural(s.needed, "more movie")} on time to get into the raffle. There ${s.roundsLeft === 1 ? "is 1 chance" : `are ${s.roundsLeft} chances`} left.`
      : "There aren’t enough movies left to reach the raffle this season. Your points still count for the crown, and a new season starts soon!";
  const chips = (x) => [["Rated", x.rate], ["Closest guess", x.guess], ["Voted", x.vote], ["Favorite review", x.win]].filter(([, n]) => n)
    .map(([label, n]) => h("span", { className: "chip", textContent: `${label} +${n}` }));
  return [
    h2("My Stats"),
    oldMe ? section(h3(`Season ${closing.number} wraps up soon`), p(`You have ${plural(oldMe.points, "point")}${oldMe.qualified ? " and you’re in the raffle! 🎉" : "."} Results come ${when(v, closing.endsAt)}.`), go("See the standings", "standings", "btn ghost")) : null,
    p(`Season ${v.season.number}`, "center muted"),
    section(h("div", { className: "tiles" },
      h("div", {}, h("b", { textContent: s.points }), h("span", { textContent: s.points === 1 ? "point" : "points" })),
      h("div", {}, h("b", { textContent: s.points ? `#${s.rank}` : "–" }), h("span", { textContent: "place" })),
      h("div", {}, h("b", { textContent: s.wins }), h("span", { textContent: s.wins === 1 ? "review win" : "review wins" }))),
    p("Each point is one raffle ticket.", "center muted")),
    section(h3(`Movies rated on time: ${s.rated}`),
      h("div", { className: "frames", role: "img", ariaLabel: `${Math.min(s.rated, min)} of the ${min} needed for the raffle` },
        Array.from({ length: min }, (_, i) => h("span", { className: i < s.rated ? "full" : "", textContent: i < s.rated ? "★" : "" }))),
      p(raffle),
      s.odds ? p(`If the raffle were drawn now, you’d have about a ${Math.max(1, Math.round(s.odds * 100))}% chance of winning.`, "muted") : null),
    v.me.tickets ? section(h("div", { className: "golden still" }, h("small", { textContent: plural(v.me.tickets, "ticket") }), h("b", { textContent: "Golden Ticket" })), p("You can use it when it’s your turn to pick.", "center")) : null,
    twinSection(v),
    badgeSection(v),
    section(h3("Where your points came from"), s.history.length ? s.history.map((x) => h("a", { className: "row-link", href: `#/movie/${x.id}` },
      h("span", { className: "grow" }, h("b", { textContent: x.title }),
        x.total ? h("span", {}, chips(x)) : h("span", { className: "muted", textContent: x.late ? "Reviewed late, so no points" : x.open ? "Nothing yet" : "No points" }),
        x.total && x.open ? h("span", { className: "muted", textContent: "More may be on the way" }) : null),
      h("span", { className: "mini-score", textContent: `+${x.total}` }))) : p("Your points will be listed here after the first movie.", "muted"),
    go("How points work", "help", "btn ghost")),
  ];
}

let form = null; // the profile being edited: { id, name, favorites, alerts }

export function profile(app) {
  const { v } = app;
  if (form?.id !== v.me.id) form = { id: v.me.id, name: v.me.name, favorites: [...v.me.favorites], alerts: v.me.alerts };
  const name = h("input", { type: "text", maxLength: 40, value: form.name, autocomplete: "given-name", oninput: () => { form.name = name.value; } });
  const save = button("Save my profile", async () => {
    const ok = await app.act("saveProfile", { name: form.name, alerts: form.alerts, favorites: form.favorites.map((f) => f.id) }, { quiet: true });
    if (!ok) return;
    form = null;
    app.render();
    app.toast("Profile saved");
  });
  const favorite = (f, i) => h("div", { className: "person-row" }, poster(f, "tiny"), h("span", { className: "grow" }, h("b", { textContent: f.title }), h("span", { className: "muted", textContent: metaLine(f) })),
    button("Remove", () => { form.favorites.splice(i, 1); app.render(); }, "ghost small"));
  const choice = (value, title, line) => h("label", { className: "choice" },
    h("input", { type: "radio", name: "alerts", checked: form.alerts === value, onchange: () => { form.alerts = value; } }),
    h("span", {}, h("b", { textContent: title }), h("span", { className: "muted", textContent: line })));
  const unread = v.admin?.threads.reduce((n, t) => n + t.unread, 0);
  const myUnread = v.messages.filter((m) => m.fromAdmin && !m.seen).length;
  const menu = (label, route, count, iconName) => h("a", { className: "row-link menu", href: `#/${route}` }, icon(iconName), h("b", { className: "grow", textContent: label }), count ? h("span", { className: "badge", textContent: count }) : null, h("span", { ariaHidden: "true", textContent: "›" }));

  return [
    h2("Profile"),
    section(
      v.admin ? menu("Admin", "admin", unread, "stats") : menu("Message the admin", "messages", myUnread, "profile"),
      menu("Notifications", "alerts", v.unread, "alerts"), menu("Help", "help", 0, "help")),
    section(h3("Your name"), h("label", {}, h("span", { className: "sr-only", textContent: "Your name" }), name)),
    section(h3("Your top 3 favorites"),
      p("Other people may be offered these as a Family Favorite. You’ll never be offered your own."),
      form.favorites.map(favorite),
      form.favorites.length < 3
        ? filmSearch(app, `Add a favorite (${3 - form.favorites.length} left)`, (f) => { form.favorites.push(f); app.render(); }, (f) => (form.favorites.some((x) => x.id === f.id) ? "Already on your list" : null))
        : p("To add a different one, remove one first.", "hint")),
    section(h3("Which notifications do you want?"),
      choice("all", "All of them", "Includes reminders and replies to your reviews"),
      choice("essential", "Just the important ones", "Your turn, new movies, last call, Friday’s reveal, raffle and messages")),
    h("div", { className: "stack sticky" }, save),
    app.deviceAlerts ? app.deviceAlerts() : null,
  ];
}

export function season({ v }, id) {
  const s = v.hallOfFame.find((x) => String(x.number) === id);
  if (!s) return [back("Standings", "standings"), h2("Season"), section(p("That season hasn’t finished yet."))];
  const total = s.entries.reduce((n, e) => n + e.points, 0);
  return [
    back("Standings", "standings"), h2(`Season ${s.number}`),
    p(`Finished ${dateOf(v, s.at)}`, "center muted"),
    section(h("div", { className: `golden ${s.raffleWinner ? "won" : "still"}` }, h("small", { textContent: "Golden Ticket" }), h("b", { textContent: s.raffleWinner ? nameOf(v, s.raffleWinner) : "Not won" })),
      p(s.raffleWinner ? "Can pick any movie the club hasn’t had, on one future turn." : "Nobody rated enough movies to be in the raffle.", "center")),
    recapSection(v, s.recap),
    section(h3("👑 Most points"), p(s.crowned.length ? `${names(v, s.crowned)}, with ${plural(s.topPoints, "point")}` : "Nobody scored this season.")),
    s.entries.length ? section(h3("Who was in the raffle"), s.entries.map((e) => h("div", { className: "person-row" }, avatar(v, e.id), h("span", { className: "grow", textContent: nameOf(v, e.id) }),
      h("span", { className: "muted", textContent: `${plural(e.points, "ticket")} (${Math.round((e.points / total) * 100)}%)` })))) : null,
  ];
}

export async function seasonMoment({ v }, id) {
  const s = v.hallOfFame.find((x) => String(x.number) === id);
  const key = `seen-raffle-${v.me.id}-${id}`;
  if (!s?.raffleWinner || local.get(key)) return;
  local.set(key, true);
  await raffleReveal(s.entries.map((e) => nameOf(v, e.id)), nameOf(v, s.raffleWinner), s.raffleWinner === v.me.id ? "That’s you! Use it on one of your turns to pick any movie." : "They can pick any movie they like on a future turn.");
}

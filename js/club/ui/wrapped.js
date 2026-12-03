// "Wrapped": the end-of-season and end-of-year special, one highlight at a time.
import { h } from "../../dom.js";
import { p, section, button, go, back, avatar, nameOf, plural } from "./parts.js";

let at = { key: null, n: 0 };

function slides(v, w) {
  const who = (ids) => ids.map((id) => nameOf(v, id)).join(" and ");
  const slide = (icon, label, big, line, ids = []) => ({ icon, label, big, line, ids });
  const movie = (icon, label, f) => f && slide(icon, label, f.title, `${f.average.toFixed(1)} stars · picked by ${nameOf(v, f.pickerId)}`, [f.pickerId]);
  const rater = (icon, label, x) => x && slide(icon, label, nameOf(v, x.id), `average ${x.average.toFixed(1)} stars`, [x.id]);
  const mine = w.mine;
  return [
    slide("🎬", `${w.title} Wrapped`, plural(w.movies, "movie"), "watched together. Here’s how it went."),
    movie("🥇", "The best movie", w.best),
    movie("🍅", "The Razzie goes to", w.worst),
    movie("⚔️", "We could not agree on", w.divisive),
    w.picker && slide("🎩", "Best picker", nameOf(v, w.picker.id), `picks averaged ${w.picker.average.toFixed(1)} stars`, [w.picker.id]),
    rater("😊", "Most generous", w.generous),
    rater("🧐", "Toughest critic", w.harshest),
    w.guesser && slide("🎯", "Best guesser", who(w.guesser.ids), plural(w.guesser.n, "closest guess", "closest guesses"), w.guesser.ids),
    w.reviewer && slide("🏆", "Review champion", who(w.reviewer.ids), plural(w.reviewer.n, "win"), w.reviewer.ids),
    w.crowned?.length && slide("👑", "The crown", who(w.crowned), "most points this season", w.crowned),
    mine && slide("🍿", "Your turn in the spotlight", plural(mine.rated, "movie"), `rated on time, ${mine.average.toFixed(1)} stars on average`, [v.me.id]),
    mine && slide("❤️", "Your favorite", mine.favorite.title, `you gave it ${mine.favorite.stars} stars`),
    mine?.twin && slide("👯", "Your taste twin", nameOf(v, mine.twin.id), `you agreed ${mine.twin.percent}% of the time`, [mine.twin.id]),
    slide("🎞️", "That’s a wrap!", "See you next time", "You can replay this from Standings."),
  ].filter(Boolean);
}

export function wrapped(app, key) {
  const { v } = app;
  const w = v.wraps.find((x) => x.key === key);
  if (!w) return [back("Standings", "standings"), section(p("This one isn’t ready yet. It appears when it’s all over."))];
  if (at.key !== key) at = { key, n: 0 };
  const all = slides(v, w);
  const stage = h("div", { className: "wrapped", ariaLive: "polite" });
  const draw = () => {
    const s = all[at.n];
    const move = (by) => { at.n = Math.min(all.length - 1, Math.max(0, at.n + by)); draw(); };
    stage.replaceChildren(
      h("div", { className: "dots", role: "img", ariaLabel: `${at.n + 1} of ${all.length}` }, all.map((_, i) => h("span", { className: i <= at.n ? "on" : "" }))),
      h("div", { className: `slide tone-${at.n % 4}` },
        h("span", { className: "slide-icon", ariaHidden: "true", textContent: s.icon }),
        h("p", { className: "slide-label", textContent: s.label }),
        s.ids.length ? h("div", { className: "slide-faces" }, s.ids.slice(0, 4).map((id) => avatar(v, id))) : null,
        h("p", { className: "slide-big", textContent: s.big }),
        h("p", { textContent: s.line })),
      h("div", { className: "pair" },
        at.n ? button("Back", () => move(-1), "ghost") : h("span"),
        at.n < all.length - 1 ? button("Next", () => move(1), "btn") : go("Done", "standings")));
  };
  draw();
  return [back("Standings", "standings"), stage];
}

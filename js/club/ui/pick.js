// Picking the movie: five A-or-B choices, the curtain, then one of five movies. Or a Golden Ticket.
import { h } from "../../dom.js";
import { p, h2, section, button, back, poster, metaLine, metaRow, scores, storyLine, trailerPlayer, imdbPill, catChip, dialog, when, go, local, goldenTicket } from "./parts.js";
import { curtainStage, nowShowing, wait } from "./fx.js";

// Where this person is in their turn. Choices are saved by the rules; this only remembers which pair is on screen,
// and which of the five movies is open.
let showing = { round: null, pair: 0, open: 0 };

export function pick(app) {
  const { v } = app;
  const r = v.rounds[0];
  if (!r.draw) {
    return [back("This Week", "home"), h2("Picking"),
      section(p(r.film && r.pickerId === v.me.id ? `This week’s movie is set: ${r.film.title}.` : "It isn’t your turn to pick right now. You’ll get a message when it is."), go("See this week", "home"))];
  }
  if (showing.round !== r.id) showing = { round: r.id, pair: r.draw.choices.length, open: 0 };
  if (r.draw.offers) return offersScreen(app, r);
  if (local.get(`pick-started-${v.me.id}-${r.id}`) || r.draw.choices.length) {
    return showing.pair < r.draw.pairs.length ? pairScreen(app, r) : readyScreen(app, r);
  }
  return introScreen(app, r);
}

function introScreen(app, r) {
  const { v } = app;
  const start = button("Let’s go", () => { local.set(`pick-started-${v.me.id}-${r.id}`, true); app.render(); });
  return [
    back("This Week", "home"), h2("Your turn to pick!"),
    section(h("ol", { className: "steps" },
      h("li", {}, h("b", { textContent: "Choose A or B, five times. " }), "You’ll only see the type of movie, not the movie itself."),
      h("li", {}, h("b", { textContent: "Open the curtain. " }), "One movie appears for each type you kept."),
      h("li", {}, h("b", { textContent: "Pick one for the family. " }), "You can swap one movie for a different one.")),
    p(`Take your time. You have until ${when(v, r.times.autoPick)}, and your choices are saved as you go.`, "muted"),
    h("div", { className: "stack" }, start)),
    v.me.tickets ? ticketCard(app) : null,
  ];
}

function strip(draw, current) {
  return h("ol", { className: "filmstrip", ariaLabel: "Your choices so far" }, draw.pairs.map((pair, i) => {
    const side = draw.choices[i];
    const kept = side === undefined ? null : pair[side];
    return h("li", { className: `${kept ? "kept" : ""} ${i === current ? "now" : ""}`, ariaLabel: kept ? kept.label : `Choice ${i + 1}`, title: kept?.label ?? "", textContent: kept ? kept.icon : i + 1 });
  }));
}

function pairScreen(app, r) {
  const { draw } = r;
  const at = showing.pair;
  let busy = false;
  const doors = draw.pairs[at].map((c, side) => {
    const card = h("button", { type: "button", className: `door side-${side} ${draw.choices[at] === side ? "was" : ""}`, ariaLabel: `${side ? "B" : "A"}: ${c.kind ? `${c.kind}, ` : ""}${c.label}. ${c.hint}` },
      h("span", { className: "letter", textContent: side ? "B" : "A" }),
      h("span", { className: "door-icon", textContent: c.icon }),
      c.kind ? h("small", { textContent: c.kind }) : null,
      h("b", { textContent: c.label }), h("span", { className: "muted", textContent: c.hint }));
    card.onclick = async () => {
      if (busy) return; // a double tap must not answer the next pair too
      busy = true;
      card.classList.add("chosen");
      doors[1 - side].classList.add("passed");
      const ok = await app.act("choose", { pair: at, side }, { quiet: true });
      await wait(650);
      if (ok) showing.pair = at + 1;
      app.render();
    };
    return card;
  });
  return [
    at === 0 ? back("This Week", "home") : button("‹ Back one", () => { showing.pair -= 1; app.render(); }, "back"),
    h2(`Choice ${at + 1} of ${draw.pairs.length}`),
    p("Which sounds better? Tap A or B.", "center"),
    h("div", { className: "doors" }, doors[0], h("span", { className: "or", textContent: "or" }), doors[1]),
    strip(draw, at),
  ];
}

function readyScreen(app, r) {
  const { draw } = r;
  return [
    button("‹ Back one", () => { showing.pair -= 1; app.render(); }, "back"),
    h2("Ready for your movies?"),
    section(p("You kept these. Tap one if you’d like to change it."),
      h("div", { className: "kept-list" }, draw.choices.map((side, i) => {
        const c = draw.pairs[i][side];
        return h("button", { type: "button", className: "row-link", onclick: () => { showing.pair = i; app.render(); } },
          h("span", { className: "door-icon small", textContent: c.icon }), h("span", { className: "grow" }, h("b", { textContent: c.label }), h("span", { className: "muted", textContent: c.hint })), h("span", { className: "muted", textContent: "Change" }));
      })),
      p("Once the curtain opens, these are locked in.", "hint"),
      h("div", { className: "stack" }, button("Open the curtain", () => app.act("revealMovies", {})))),
  ];
}

function offersScreen(app, r) {
  const { v } = app;
  const { draw } = r;

  const choose = async (o, index) => {
    const yes = await dialog({
      title: `Pick ${o.film.title}?`,
      body: [p("Everyone will be told right away, and it can’t be changed.")],
      buttons: [["Yes, pick this movie", true], ["Go back", null, "ghost"]],
    });
    if (!yes || !(await app.act("pick", { index }, { quiet: true }))) return;
    location.hash = "#/home";
    await nowShowing(o.film, `You picked this week’s movie. Rate it by ${when(v, r.times.scores)}.`, ticketFor(app, o.film));
  };
  const swap = async (o, index) => {
    const yes = await dialog({
      title: `Swap out ${o.film.title}?`,
      body: [p(`You’ll get a different ${o.category.label} movie. You only get one swap, and you can’t get this movie back.`)],
      buttons: [["Yes, swap it", true], ["Keep it", null, "ghost"]],
    });
    if (yes) await app.act("swap", { index });
  };

  // One movie open at a time, the rest as short rows: tap a row to open it (design B).
  const cards = draw.offers.map((o, i) => (i === showing.open ? openOffer(app, o, i, draw, choose, swap)
    : h("button", { type: "button", className: "pk-row", style: `--i:${i}`, ariaLabel: `Open ${o.film.title}`, onclick: () => { showing.open = i; app.render(); } },
      poster(o.film, "tiny"),
      h("span", { className: "grow" }, h("b", { textContent: o.film.title }),
        h("span", { className: "muted", textContent: [`${o.category.icon} ${o.category.label}`, o.film.critic == null ? null : `${o.film.critic}%`].filter(Boolean).join("  ·  ") })),
      h("span", { className: "pk-more", ariaHidden: "true", textContent: "⌄" }))));

  const seenKey = `curtain-${v.me.id}-${r.id}`;
  const first = !local.get(seenKey);
  local.set(seenKey, true);
  return [
    back("This Week", "home"), h2("Your five movies"),
    p(draw.swapped ? "Pick one for everyone to watch. You’ve used your swap." : "Pick one for everyone to watch. You can swap one of them.", "center"),
    first ? curtainStage(...cards) : h("div", { className: "offers" }, cards),
    p("Tap a movie to see more about it.", "hint center"),
    v.me.tickets ? ticketCard(app) : null,
  ];
}

// The open movie: poster and scores, two lines of story, then Trailer and Pick side by side.
function openOffer(app, o, i, draw, choose, swap) {
  const info = app.info(o.film);
  const card = h("article", { className: "offer pk-open", style: `--i:${i}` });
  const screen = h("div", { className: "pk-screen" });
  const starring = (info?.cast?.map((c) => c.name) ?? o.film.actors ?? []).slice(0, 3);
  let trailer = null;
  if (info?.trailerUrl) {
    // While it plays the card is marked "playing", so background redraws wait (see app.js).
    trailer = button("▶ Trailer", () => {
      const on = !card.classList.contains("playing");
      card.classList.toggle("playing", on);
      trailer.textContent = on ? "✕ Close" : "▶ Trailer";
      screen.replaceChildren(...(on ? [trailerPlayer(info.trailerUrl)] : []));
    }, "ghost");
  }
  const story = storyLine(o.film, info);
  card.append(screen,
    h("div", { className: "offer-top" }, poster(o.film, "medium"),
      h("div", { className: "grow" }, h("p", {}, catChip(o.category)), h("h3", { textContent: o.film.title }), metaRow(o.film), scores(o.film), imdbPill(info?.imdbId))));
  if (story) card.append(h("p", { className: "pk-story", textContent: story }));
  if (starring.length) card.append(h("p", { className: "muted pk-cast", textContent: `Starring ${starring.join(", ")}` }));
  card.append(h("div", { className: "pk-buttons" }, trailer, button("Pick this one", () => choose(o, i))));
  if (!draw.swapped) card.append(button("Swap this one", () => swap(o, i), "link pk-swap"));
  return card;
}

// What the "Now showing" ticket needs: the trailer, and this week's round for its Plex button.
const ticketFor = (app, film) => ({ trailerUrl: app.info(film)?.trailerUrl, round: app.v.rounds[0], plexUrl: app.info.plex?.(film) });

function ticketCard(app) {
  return section(goldenTicket(),
    p("You have a Golden Ticket! Skip all this and pick any movie the club hasn’t had yet. Or save it for your next turn."),
    h("div", { className: "stack" }, go("Use my Golden Ticket", "ticket", "btn ghost")));
}

export function ticket(app) {
  const { v } = app;
  const r = v.rounds[0];
  if (!r.draw || !v.me.tickets) return pick(app);
  const choose = async (film) => {
    const yes = await dialog({
      title: `Use your Golden Ticket on ${film.title}?`,
      body: [p("Everyone will be told right away, and your ticket will be used up.")],
      buttons: [["Yes, use my ticket", true], ["Go back", null, "ghost"]],
    });
    if (!yes || !(await app.act("useTicket", { filmId: film.id }, { quiet: true }))) return;
    location.hash = "#/home";
    await nowShowing(film, "Your Golden Ticket pick is in!", ticketFor(app, film));
  };
  return [
    back("My turn", "pick"), h2("Golden Ticket"),
    section(p("Find any movie. It just can’t be one the club has already had."),
      filmSearch(app, "Search for a movie", choose, (f) => (v.usedFilmIds.includes(f.id) ? "We’ve already had this one" : null))),
  ];
}

// Search box with tappable results. `blocked(film)` returns a reason if it can't be chosen.
export function filmSearch(app, label, onPick, blocked = () => null) {
  const results = h("div", { className: "search-results", role: "status" });
  const input = h("input", { type: "search", placeholder: "Start typing a title…", autocomplete: "off" });
  let latest = 0;
  input.oninput = async () => {
    const mine = ++latest;
    const films = await app.client.searchFilms(input.value);
    if (mine !== latest) return; // a newer search has already answered
    results.replaceChildren(...films.map((f) => {
      const reason = blocked(f);
      return h("button", { type: "button", className: "row-link", disabled: Boolean(reason), onclick: () => onPick(f) },
        poster(f, "tiny"), h("span", { className: "grow" }, h("b", { textContent: f.title }), h("span", { className: "muted", textContent: reason ?? metaLine(f) })));
    }));
    if (!films.length && input.value.trim().length > 1) results.replaceChildren(p("No movies found. Check the spelling?", "muted"));
  };
  return h("div", {}, h("label", {}, label, input), results);
}

// Rating a movie: stars, then a guess at the group score, then an optional review with words and/or a GIF.
import { h, spinner } from "../../dom.js";
import { p, h2, h3, section, button, go, back, poster, when, plural, local, sayStars, starKind } from "./parts.js";
import { ticketStub } from "./fx.js";
import { gifImage } from "./movie.js";
import { gifSearchOn, findGifs, gifChosen } from "../gifs.js";

// One word per half star: WORDS[stars * 2].
const WORDS = ["", "Awful", "Not for me", "Meh", "It was okay", "Decent", "Pretty good", "Very good", "Really good", "Fantastic", "Loved it!"];
const MAX_GIF = 1_000_000;

export function rate(app, id) {
  const { v } = app;
  const r = v.rounds.find((x) => x.id === id);
  if (!r?.film) return [back("This Week", "home"), h2("Rate"), section(p("There’s no movie to rate yet."), go("See this week", "home"))];
  if (!r.canRate) return [back(r.film.title, `movie/${r.id}`), h2("Ratings are locked"), section(p("The score is out, so on-time ratings can’t be changed."), go("Back to the movie", `movie/${r.id}`))];

  // Anything typed is kept on this device until it's saved, in case the phone rings halfway through.
  const key = `draft-${v.me.id}-${r.id}`;
  const form = local.get(key) ?? { stars: r.mine?.stars ?? 0, guess: r.mine?.guess ?? null, text: r.mine?.text ?? "", gif: r.mine?.gif ?? null };
  const keep = () => local.set(key, form);
  const error = h("p", { className: "error", role: "alert" });

  // Stars
  // Stars: tap the right side of a star for a whole star, the left side for a half. Tapping the star you
  // already chose flips it between whole and half, for anyone who misses the side they meant.
  const wordFor = (n) => (n ? `${sayStars(n)}: ${WORDS[n * 2]}` : "Tap a star");
  const word = h("p", { className: "star-word", role: "status", textContent: wordFor(form.stars) });
  const row = h("div", { className: "star-row", role: "slider", tabIndex: 0, ariaLabel: "Your rating out of 5", ariaValueMin: "0.5", ariaValueMax: "5" });
  const paint = (pop) => {
    [...row.children].forEach((b, i) => {
      const kind = starKind(form.stars, i);
      b.firstChild.textContent = kind === "empty" ? "☆" : "★";
      b.className = `star ${kind} ${pop && kind !== "empty" ? "pop" : ""}`;
      b.style = `--i:${i}`;
    });
    row.ariaValueNow = String(form.stars || 0);
    row.ariaValueText = wordFor(form.stars);
  };
  const setStars = (n) => {
    form.stars = Math.min(5, Math.max(0.5, n)); word.textContent = wordFor(form.stars); error.textContent = ""; keep(); paint(false);
    requestAnimationFrame(() => paint(true));
  };
  for (let n = 1; n <= 5; n++) {
    row.append(h("button", { type: "button", tabIndex: -1, ariaHidden: "true", onclick: (e) => {
      const box = e.currentTarget.getBoundingClientRect();
      const left = e.detail > 0 && e.clientX < box.left + box.width / 2;
      let value = left ? n - 0.5 : n;
      if (Math.ceil(form.stars) === n) value = form.stars === n ? n - 0.5 : n; // same star again: flip
      setStars(value);
    } }, h("span", { className: "glyph" })));
  }
  row.onkeydown = (e) => {
    const by = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (by) { e.preventDefault(); setStars((form.stars || 0) + by); }
  };
  paint(false);

  // Guess (no guess after Sunday night, because the score is already out)
  const guessBox = h("div");
  const drawGuess = () => {
    if (form.guess === null) return guessBox.replaceChildren(button("Make a guess", () => { form.guess = 3; keep(); drawGuess(); }, "ghost"));
    const value = h("output", { className: "guess-value", textContent: form.guess.toFixed(1) });
    const slider = h("input", { type: "range", min: 1, max: 5, step: 0.1, value: form.guess, ariaLabel: "Your guess for the group score" });
    const set = (n) => { form.guess = Math.round(Math.min(5, Math.max(1, n)) * 10) / 10; value.textContent = form.guess.toFixed(1); slider.value = form.guess; keep(); };
    slider.oninput = () => set(Number(slider.value));
    const nudge = (label, by, name) => h("button", { type: "button", className: "round", textContent: label, ariaLabel: name, onclick: () => set(form.guess + by) });
    guessBox.replaceChildren(
      h("div", { className: "guess" }, nudge("−", -0.1, "Lower"), value, nudge("+", 0.1, "Higher")), slider,
      button("Skip the guess", () => { form.guess = null; keep(); drawGuess(); }, "link"));
  };
  drawGuess();

  // Review
  const text = h("textarea", { maxLength: 1000, rows: 4, placeholder: "Funny, honest, dramatic… it’s up to you", value: form.text });
  text.oninput = () => { form.text = text.value; keep(); };
  const gifBox = h("div", { className: "gif-box" });
  const setGif = (src) => { form.gif = src; keep(); drawGif(); };
  const useFile = (file) => {
    error.textContent = "";
    if (!file?.type.startsWith("image/")) { error.textContent = "That isn’t a GIF or picture."; return; }
    if (file.size > MAX_GIF) { error.textContent = "That GIF is too big for practice mode (the limit is 1 MB). Try a smaller one."; return; }
    const reader = new FileReader();
    reader.onload = () => setGif(reader.result);
    reader.onerror = () => { error.textContent = "We couldn’t open that file."; };
    reader.readAsDataURL(file);
  };
  // Some phone keyboards paste a GIF as a file. Not all do, which is why there are buttons too.
  text.onpaste = (e) => {
    if (!app.client.practice) return;
    const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) { e.preventDefault(); useFile(file); }
  };
  function drawGif() {
    if (form.gif) return gifBox.replaceChildren(gifImage(form.gif), button("Remove GIF", () => setGif(null), "ghost"));
    const file = h("input", { type: "file", accept: "image/gif,image/webp,image/png,image/jpeg", hidden: true, onchange: () => { if (file.files[0]) useFile(file.files[0]); } });
    const picker = gifSearchOn() ? gifSearch(setGif) : h("div", { className: "gif-picker", hidden: true },
      p("GIF search isn’t switched on yet, so here are a few stand-ins.", "hint"),
      h("div", { className: "gif-grid" }, (app.client.sampleGifs ?? []).map((src, i) =>
        h("button", { type: "button", ariaLabel: `Sample GIF ${i + 1}`, onclick: () => setGif(src) }, h("img", { src, alt: "" })))));
    gifBox.replaceChildren(
      // Uploads only exist in practice: the live club has no file storage (DEC-017), and GIF search covers it.
      h("div", { className: "pair" }, button("Find a GIF", () => { picker.hidden = !picker.hidden; picker.open?.(); }, "ghost"), app.client.practice ? button("From my phone", () => file.click(), "ghost") : null),
      picker, file);
  }
  drawGif();

  const { points } = v.rules;
  const save = button(r.mine ? "Save my changes" : "Save my rating", async () => {
    if (!form.stars) { error.textContent = "Choose your stars first."; row.scrollIntoView({ block: "center" }); return; }
    save.disabled = true;
    const first = !r.mine;
    const ok = await app.act("rate", { roundId: r.id, ...form }, { quiet: true });
    save.disabled = false;
    if (!ok) return;
    local.set(key, null);
    location.hash = `#/${r.lateNow ? `movie/${r.id}` : "home"}`;
    if (!first) return app.toast("Changes saved");
    if (r.lateNow) await ticketStub("Review added!", "Thanks for catching up. Reviews added late don’t earn points, but everyone can enjoy them after the reveal.", 0);
    else await ticketStub("Rating saved!", `It stays secret until ${when(v, r.times.scores)}. You can change it until then.`, points.rate);
    app.celebrate?.();
  });

  return [
    back(r.film.title, `movie/${r.id}`),
    h("div", { className: "rate-head" }, poster(r.film, "small"), h2(`Rate ${r.film.title}`)),
    r.lateNow ? section(p("You’re adding this after the score came out, so it won’t earn points or change the group score. Your review still counts as part of the fun!")) : null,
    section(h3("How was it?"), row, word, p("Tip: tap the left side of a star for a half star.", "hint center")),
    r.lateNow ? null : section(h3("Guess the group’s score"),
      p(`What will everyone’s ratings average out to? The closest guess earns ${plural(points.guess, "point")}, and ties all get it. You can skip this.`), guessBox),
    section(h3("Write a review"),
      p(r.lateNow ? "Words, a GIF, or both. You can skip this." : `Words, a GIF, or both. It’s optional, but you need one to win favorite review (${plural(points.win, "point")}).`),
      h("label", {}, h("span", { className: "sr-only", textContent: "Your review" }), text), gifBox),
    error,
    h("div", { className: "stack sticky" }, save),
  ];
}

// The GIF search panel. Starts with what's trending; typing searches (after a short pause, so each
// keystroke isn't its own search). KLIPY requires the "Search KLIPY" placeholder and its result order.
function gifSearch(choose) {
  const input = h("input", { type: "search", placeholder: "Search KLIPY", enterKeyHint: "search", ariaLabel: "Search for a GIF" });
  const grid = h("div", { className: "gif-grid", ariaLive: "polite" });
  const status = h("p", { className: "hint", role: "status" });
  const more = button("More GIFs", () => load(false), "ghost");
  more.hidden = true;
  let page = 1, asked = "", timer = 0, started = false, busy = 0;

  async function load(fresh) {
    const q = input.value;
    if (fresh) { page = 1; asked = q; }
    const mine = ++busy;
    status.replaceChildren(spinner());
    more.hidden = true;
    try {
      const { gifs, more: hasMore } = await findGifs(asked, page);
      if (mine !== busy) return; // a newer search started while this one was loading
      const tiles = gifs.map((g) => h("button", { type: "button", ariaLabel: g.title || "GIF", onclick: () => { gifChosen(g.slug, asked); choose(g.url); } },
        h("img", { src: g.preview, alt: "", loading: "lazy" })));
      if (fresh) grid.replaceChildren(...tiles); else grid.append(...tiles);
      status.textContent = fresh && !gifs.length ? "No GIFs found. Try another word." : "";
      page += 1;
      more.hidden = !hasMore;
    } catch (e) {
      if (mine === busy) status.textContent = e.message;
    }
  }
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => load(true), 500); };
  input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); load(true); } };

  const panel = h("div", { className: "gif-picker", hidden: true }, input, status, grid, more, p("Powered by KLIPY", "hint small"));
  panel.open = () => { if (!started) { started = true; load(true); } if (!panel.hidden) input.focus(); };
  return panel;
}

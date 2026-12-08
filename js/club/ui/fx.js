// The fun moments. Each can be skipped with one tap, and people whose phone asks for less motion
// get the same information without the movement.
import { h } from "../../dom.js";
import { goldenTicket, medal } from "./parts.js";
import { button, poster, metaLine } from "./parts.js";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const wait = (ms) => new Promise((done) => setTimeout(done, calm() ? 0 : ms));

export function confetti(host) {
  if (calm()) return;
  const canvas = h("canvas", { className: "confetti", ariaHidden: "true" });
  host.append(canvas);
  const { clientWidth: w, clientHeight: height } = canvas;
  canvas.width = w; canvas.height = height;
  const g = canvas.getContext("2d");
  const colors = ["#d4af6a", "#f3e2b3", "#eaeef7", "#5b7bd5", "#c19e5a"];
  const bits = Array.from({ length: 110 }, (_, i) => ({
    x: w / 2, y: height * 0.35, dx: (Math.random() - 0.5) * 13, dy: -Math.random() * 11 - 2,
    size: 5 + Math.random() * 6, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.3, color: colors[i % colors.length],
  }));
  const start = performance.now();
  (function frame(t) {
    if (t - start > 3500 || !canvas.isConnected) return canvas.remove();
    g.clearRect(0, 0, w, height);
    for (const b of bits) {
      b.x += b.dx; b.y += b.dy; b.dy += 0.28; b.dx *= 0.99; b.turn += b.spin;
      g.save(); g.translate(b.x, b.y); g.rotate(b.turn); g.fillStyle = b.color;
      g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2); g.restore();
    }
    requestAnimationFrame(frame);
  })(start);
}

// A full-screen moment. `fill(box)` adds what's inside; it ends when the button is tapped (or Escape is pressed).
function spotlight({ label, done = "Continue", fill }) {
  return new Promise((resolve) => {
    const box = h("dialog", { className: "spotlight", ariaLabel: label });
    const inner = h("div", { className: "spotlight-in" });
    const close = () => { box.close(); box.remove(); resolve(); };
    box.oncancel = (e) => { e.preventDefault(); close(); };
    box.append(inner, button(done, close));
    document.body.append(box);
    box.showModal();
    fill(inner, box);
  });
}

// Newly earned badges, all in one moment however many there are.
export function badgeReveal(list) {
  const one = list.length === 1;
  return spotlight({
    label: one ? `Badge unlocked: ${list[0].label}` : `${list.length} badges unlocked`, done: "Nice!",
    fill(inner, box) {
      inner.append(h("p", { className: "eyebrow", textContent: one ? "Badge unlocked" : `${list.length} badges unlocked` }),
        h("div", { className: `unlocked ${one ? "one" : ""}` }, list.map((b) => h("div", {}, medal(b, "big"), h("b", { textContent: b.label }),
          one ? h("p", { className: "muted", textContent: b.hint }) : null))));
      confetti(box);
    },
  });
}

// Striped curtains that part to show what's behind them. Returns the stage to put on the page.
export function curtainStage(...kids) {
  const stage = h("div", { className: "curtain-stage" }, ...kids);
  if (calm()) return stage;
  stage.append(h("div", { className: "drape left", ariaHidden: "true" }), h("div", { className: "drape right", ariaHidden: "true" }));
  setTimeout(() => stage.querySelectorAll(".drape").forEach((d) => d.remove()), 2300);
  return stage;
}

// The movie as a cinema ticket: poster and title, then a stub with whatever scores and trailer we have.
export function movieTicket(film, trailerUrl = null) {
  const score = (value, good, bad, label) => (value == null ? null : h("div", {},
    h("img", { src: `img/${value >= 60 ? good : bad}.png`, alt: "" }), h("b", { textContent: `${value}%` }), h("small", { textContent: label })));
  const stub = [
    score(film.critic, "rt-fresh", "rt-rotten", "critics"),
    score(film.audience, "rt-popcorn", "rt-popcorn-spilled", "audience"),
    trailerUrl ? h("a", { href: trailerUrl, target: "_blank", rel: "noopener" }, h("b", { textContent: "▶" }), h("small", { textContent: "trailer" })) : null,
  ].filter(Boolean);
  return h("div", { className: "tk" },
    h("div", { className: "tk-body" }, poster(film, "big"), h("h2", { textContent: film.title }), h("p", { textContent: metaLine(film) })),
    stub.length ? h("div", { className: "tk-stub" }, ...stub) : null,
    h("span", { className: "tk-stamp", textContent: "Admit all", ariaHidden: "true" }));
}

export function nowShowing(film, line, trailerUrl = null) {
  return spotlight({
    label: `Now showing: ${film.title}`, done: "Let’s watch!",
    async fill(inner, box) {
      const ticket = movieTicket(film, trailerUrl);
      inner.append(
        h("div", { className: "marquee" }, h("span", { textContent: "Now showing" })),
        h("div", { className: "tk-slot", ariaHidden: "true" }), h("div", { className: "tk-feed" }, ticket),
        h("p", { className: "tk-line", textContent: line }));
      await wait(1700); // the ticket finishes feeding out of the slot
      ticket.classList.add("stamped");
      await wait(250);
      confetti(box);
    },
  });
}

// "Admit one": a ticket stub for each raffle ticket just earned.
export function ticketStub(title, line, tickets) {
  return spotlight({
    label: title, done: "Great!",
    fill(inner) {
      if (tickets) inner.append(h("div", { className: "stub" }, h("small", { textContent: "Admit one" }), h("b", { textContent: `+${tickets}` }), h("span", { textContent: tickets === 1 ? "raffle ticket" : "raffle tickets" })));
      inner.append(h("h2", { textContent: title }), h("p", { textContent: line }));
    },
  });
}

export function scoreReveal(round, guessLine) {
  return spotlight({
    label: `The group score for ${round.film.title}`, done: round.voting ? "Read the reviews" : "Continue",
    async fill(inner) {
      const number = h("div", { className: "big-score", textContent: "?" });
      const after = h("div");
      inner.append(h("p", { className: "muted", textContent: "The family gave" }), h("h2", { textContent: round.film.title }), number, after);
      const target = round.score.average;
      if (!calm()) {
        number.classList.add("rolling");
        for (let i = 0; i < 16; i++) { number.textContent = (1 + Math.random() * 4).toFixed(1); await wait(50 + i * 9); }
        number.classList.remove("rolling");
      }
      number.textContent = target.toFixed(1);
      number.classList.add("landed");
      after.append(h("p", { textContent: `out of 5, from ${round.score.count} ${round.score.count === 1 ? "rating" : "ratings"}` }));
      if (guessLine) after.append(h("p", { className: "guess-line", textContent: guessLine }));
    },
  });
}

export function winnerReveal(title, names, line) {
  return spotlight({
    label: `${title}: ${names}`, done: "See who wrote what",
    async fill(inner, box) {
      const plate = h("div", { className: "nameplate" }, h("span", { textContent: "🎭 Mystery reviewer" }));
      inner.append(h("div", { className: "trophy", ariaHidden: "true", textContent: "🏆" }), h("p", { className: "muted", textContent: title }), plate);
      await wait(1300);
      plate.classList.add("flip");
      await wait(350);
      plate.firstChild.textContent = names;
      inner.append(h("p", { textContent: line }));
      confetti(box);
    },
  });
}

// The raffle: names spin past, slow down, and stop on the winner, who was already drawn by the rules.
export function raffleReveal(names, winner, line) {
  return spotlight({
    label: `The Golden Ticket goes to ${winner}`, done: "Hooray!",
    async fill(inner, box) {
      const ticket = goldenTicket({ name: "…" });
      inner.append(h("p", { className: "muted", textContent: "The Golden Ticket goes to" }), ticket);
      const name = ticket.querySelector("b");
      if (!calm() && names.length > 1) {
        for (let i = 0; i < 26; i++) { name.textContent = names[i % names.length]; await wait(45 + i * i * 0.55); }
      }
      name.textContent = winner;
      ticket.classList.add("won");
      inner.append(h("p", { textContent: line }));
      confetti(box);
    },
  });
}

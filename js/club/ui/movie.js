// One movie's page: what it is, then the score, mystery reviews and voting, and finally who wrote what.
import { h } from "../../dom.js";
import { p, linkedText, h2, h3, section, button, go, back, poster, starText, when, left, withCrown, nameOf, avatar, plural, local, split, storyLine } from "./parts.js";
import { movieBanner, castRow } from "./banner.js";
import { scoreReveal, winnerReveal } from "./fx.js";

export function movie(app, id) {
  const { v } = app;
  const r = v.rounds.find((x) => x.id === id);
  if (!r?.film) return [back("Movies", "movies"), h2("Not found"), section(p("We couldn’t find that movie."), go("See all movies", "movies"))];
  const body = [
    back("Movies", "movies"),
    movieBanner(app, r, { full: true }),
    myRating(v, r),
  ];
  if (r.stage === "voting" || r.stage === "done") {
    // Someone who hasn't watched it yet shouldn't stumble into spoilers.
    if (!r.mine && !local.get(`spoilers-${v.me.id}-${r.id}`)) body.push(spoilerGuard(app, r));
    else body.push(scoreCard(v, r), ...(r.stage === "voting" ? votingPart(app, r) : revealedPart(app, r)));
  }
  body.push(aboutFilm(r.film, app.info(r.film)));
  if (r.passedOver?.length) body.push(passedOver(v, r));
  // The movie itself on the left; ratings, reviews and facts on the right.
  const [crumb, hero, ...rest] = body;
  return [crumb, split([hero], rest)];
}

function aboutFilm(film, info) {
  // The movie's own page has room for the whole story, once the details have loaded.
  const story = info?.overview || storyLine(film, info);
  return section(story ? [h3("The story"), p(story)] : null, castRow(film, info) ? [h3("Cast"), castRow(film, info)] : null,
    film.directors?.length ? h("p", {}, h("span", { className: "muted", textContent: "Directed by " }), film.directors.join(", ")) : null);
}

function myRating(v, r) {
  if (!r.mine) {
    const line = r.lateNow ? "You haven’t rated this one. It’s never too late to add your review. It just won’t earn points."
      : `Watched it? Rate it by ${when(v, r.times.scores)} to earn your points.`;
    return section(p(line), h("div", { className: "stack" }, go(r.lateNow ? "Add my review" : "Rate this movie", `rate/${r.id}`, r.lateNow ? "btn ghost" : "btn")));
  }
  return section(h3("Your rating"), starText(r.mine.stars),
    r.mine.text ? linkedText(r.mine.text) : null, r.mine.gif ? gifImage(r.mine.gif) : null,
    r.mine.guess ? p(`Your guess for the group score: ${r.mine.guess.toFixed(1)}`, "muted") : null,
    r.canRate ? go("Change my rating", `rate/${r.id}`, "btn ghost") : null);
}

function spoilerGuard(app, r) {
  return section(h3("⚠️ Spoilers ahead"), p("You haven’t rated this movie yet, and reviews might give things away."),
    h("div", { className: "stack" }, button("Show me anyway", () => { local.set(`spoilers-${app.v.me.id}-${r.id}`, true); app.render(); }, "ghost")));
}

const guessText = (r) => {
  if (!r.mine?.guess || r.mine.late) return null;
  if (!r.closest) return "Too few people rated this one for guesses to count.";
  const tie = r.closest.count > 1 ? ` (tied with ${r.closest.count - 1} ${r.closest.count === 2 ? "other" : "others"})` : "";
  return r.guessHit ? `🎯 Closest guess${tie}! You said ${r.mine.guess.toFixed(1)}. That’s a point.`
    : `You guessed ${r.mine.guess.toFixed(1)}. The closest guess was ${r.closest.guess.toFixed(1)}.`;
};

function scoreCard(v, r) {
  if (!r.score.count) return section(h3("Group score"), p("Nobody rated this one in time."));
  const most = Math.max(...r.score.breakdown);
  return section(h3("Group score"),
    h("div", { className: "big-score landed", textContent: r.score.average.toFixed(1) }),
    p(`out of 5, from ${plural(r.score.count, "rating")}`, "center muted"),
    h("ul", { className: "bars" }, [5, 4, 3, 2, 1].map((n) => {
      const count = r.score.breakdown[n - 1];
      return h("li", { ariaLabel: `${plural(n, "star")}: ${count}` }, h("span", { textContent: `${n} ★` }),
        h("span", { className: "bar" }, h("span", { style: `width:${most ? (count / most) * 100 : 0}%` })), h("span", { textContent: count }));
    })),
    guessText(r) ? p(guessText(r), "center") : null);
}

export const gifImage = (src) => h("img", { className: "gif", src, alt: "GIF in this review", loading: "lazy" });

const drafts = {}; // replies being typed, so a refresh doesn't lose them

// ---------- voting (Sunday night to Friday) ----------
function votingPart(app, r) {
  const { v } = app;
  const closes = when(v, r.times.reveal);
  if (!r.voting) return [section(h3("Reviews"), p(`There weren’t enough reviews for a vote this week. You’ll see who gave what on ${closes}.`))];
  const others = r.entries.filter((e) => !e.mine);
  const intro = r.canVote
    ? (r.myVote ? `Your vote is in. You can change it until ${closes}.` : "Who wrote these? Nobody knows yet! Vote for the one you like best and earn a point.")
    : r.mine?.late || !r.mine ? "Only people who rated by Sunday night can vote, but you can read along."
      : "Voting is open.";
  return [section(
    h3("Mystery reviews"), p(intro),
    p(`${r.votesIn} of ${r.votersTotal} votes in. ${left(v, r.times.reveal).replace(/^./, (c) => c.toUpperCase())}. Names and the winner are revealed ${closes}. Until then, a reviewer’s own replies are signed “The reviewer”.`, "hint"),
    h("div", { className: "posts" }, [...others, ...r.entries.filter((e) => e.mine)].map((e) => {
      const mineVote = r.myVote === e.entry;
      return h("article", { className: `post mystery-post ${mineVote ? "voted" : ""}` },
        h("div", { className: "post-head" }, h("span", { className: "avatar mask", ariaHidden: "true", textContent: "🎭" }), h("b", { textContent: e.mine ? "Your review (only you can see this is yours)" : "Mystery reviewer" })),
        e.text ? linkedText(e.text) : null, e.gif ? gifImage(e.gif) : null,
        mineVote ? h("span", { className: "stamp", textContent: "My vote" })
          : r.canVote && !e.mine ? button(r.myVote ? "Change my vote to this" : "Vote for this one", async () => {
            const first = !r.myVote;
            if (await app.act("vote", { roundId: r.id, entry: e.entry })) app.toast(first ? "Your vote is in! 🗳️" : "Vote changed", first ? `That’s ${plural(v.rules.points.vote, "raffle ticket")}.` : "");
          }, r.myVote ? "ghost" : "") : null,
        talk(app, r, e, "the mystery reviewer"));
    })))];
}

// ---------- after Friday's reveal ----------

function revealedPart(app, r) {
  const { v } = app;
  const said = r.posts.filter((x) => x.text || x.gif);
  const onlyStars = r.posts.filter((x) => !x.text && !x.gif);
  return [
    section(h3("Who wrote what"),
      said.length ? h("div", { className: "posts" }, said.map((x) => post(app, r, x))) : p("Nobody wrote a review for this one.")),
    onlyStars.length ? section(h3("Just the stars"), onlyStars.map((x) => h("div", { className: "person-row" }, avatar(v, x.author), h("span", { className: "grow", textContent: withCrown(v, x.author) }),
      x.late ? h("span", { className: "muted", textContent: "late" }) : null, starText(x.stars)))) : null,
  ];
}

// Reactions, replies and a reply box under a review. Before Friday the author's own replies show as "The reviewer".
function talk(app, r, x, authorName) {
  const { v } = app;
  const at = { roundId: r.id, entry: x.entry };
  const key = `${v.me.id}-${x.entry}`;
  const reply = h("textarea", { rows: 1, maxLength: 500, placeholder: "Write a reply…", ariaLabel: `Reply to ${authorName}`, value: drafts[key] ?? "" });
  reply.oninput = () => { drafts[key] = reply.value; };
  const send = async () => {
    const text = reply.value;
    if (!text.trim()) return reply.focus();
    delete drafts[key];
    if (!(await app.act("reply", { ...at, text }))) drafts[key] = text;
  };
  const who = (y) => (y.by ? [avatar(v, y.by), nameOf(v, y.by)] : [h("span", { className: "avatar mask", ariaHidden: "true", textContent: "🎭" }), "The reviewer"]);
  return [
    h("div", { className: "reactions" }, x.reactions.map((e) => h("button", {
      type: "button", className: e.mine ? "mine" : "", ariaPressed: String(e.mine), ariaLabel: `${e.emoji} ${e.count}`,
      title: e.who ? e.who.map((id) => nameOf(v, id)).join(", ") : "", textContent: e.count ? `${e.emoji} ${e.count}` : e.emoji,
      onclick: () => app.act("react", { ...at, emoji: e.emoji }),
    }))),
    x.replies.length ? h("div", { className: "replies" }, x.replies.map((y) => {
      const [face, name] = who(y);
      return h("div", { className: "reply" }, face, h("div", {}, h("b", { textContent: name }), linkedText(y.text)));
    })) : null,
    h("div", { className: "reply-box" }, reply, button("Reply", send, "ghost")),
  ];
}

function post(app, r, x) {
  const { v } = app;
  return h("article", { className: `post ${x.won ? "won" : ""}` },
    x.won ? h("div", { className: "ribbon", textContent: "🏆 Favorite review" }) : null,
    h("div", { className: "post-head" }, avatar(v, x.author), h("span", { className: "grow" }, h("b", { textContent: withCrown(v, x.author) }),
      x.late ? h("small", { className: "muted", textContent: " watched it late" }) : null), starText(x.stars)),
    x.text ? linkedText(x.text) : null, x.gif ? gifImage(x.gif) : null,
    r.voting && !x.late ? p(plural(x.votes, "vote"), "hint") : null,
    talk(app, r, x, nameOf(v, x.author)));
}

function passedOver(v, r) {
  return section(h("details", {}, h("summary", { textContent: `What ${nameOf(v, r.pickerId) === "You" ? "you" : nameOf(v, r.pickerId)} passed over` }),
    r.passedOver.map((o) => h("div", { className: "person-row" }, poster(o.film, "tiny"), h("span", { className: "grow" }, h("b", { textContent: o.film.title }), h("span", { className: "muted", textContent: `${o.category.icon} ${o.category.label}` })))),
    r.categoriesLeftOut?.length ? p(`Types not chosen: ${r.categoriesLeftOut.map((c) => c.label).join(", ")}`, "hint") : null));
}

// Plays the score or winner moment the first time each person opens it. Called after the page is shown.
export async function movieMoment(app, id) {
  const { v } = app;
  const r = v.rounds.find((x) => x.id === id);
  if (!r?.film || !r.score?.count || (!r.mine && !local.get(`spoilers-${v.me.id}-${r.id}`))) return;
  const once = (what) => {
    const key = `seen-${what}-${v.me.id}-${r.id}`;
    if (local.get(key)) return false;
    local.set(key, true);
    return true;
  };
  if (r.stage === "voting" && once("score")) await scoreReveal(r, guessText(r));
  if (r.stage === "done" && r.winners.length && once("winner")) {
    const names = r.winners.map((id2) => nameOf(v, id2)).join(" and ");
    const votes = r.posts.find((x) => x.won).votes;
    await winnerReveal(r.winners.length > 1 ? "It’s a tie for favorite review" : "Favorite review goes to", names, `${plural(votes, "vote")}${r.winners.length > 1 ? " each" : ""}, worth ${plural(Math.ceil(v.rules.points.win / r.winners.length), "point")}${r.winners.length > 1 ? " each" : ""}.`);
  }
}

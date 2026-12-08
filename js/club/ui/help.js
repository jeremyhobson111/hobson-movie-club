// Help, notifications, messages, and the admin's inbox.
import { h } from "../../dom.js";
import { p, h2, h3, section, button, go, back, when, happened, avatar, nameOf, dialog, plural } from "./parts.js";

// ---------- help ----------
export function help({ v }) {
  const { points, guessMinRaters } = v.rules;
  const r = v.rounds[0];
  const topic = (title, ...body) => h("details", { className: "topic" }, h("summary", { textContent: title }), ...body);
  return [
    h2("Help"),
    section(h3("New to the club?"), p("The tutorial walks through everything, with pictures and a short video."),
      h("div", { className: "stack" }, h("a", { className: "btn", href: "tutorial.html", textContent: "▶ Open the tutorial" }))),
    section(p("Or tap a question to see the answer.")),
    h("div", { className: "topics" },
      topic("What’s this week’s movie?", p(r.film ? `It’s ${r.film.title}. You can always find it on the This Week tab.` : `It hasn’t been picked yet. ${nameOf(v, r.pickerId)} will choose it by ${when(v, r.times.autoPick)}.`), go("Go to This Week", "home", "btn ghost")),
      topic("How do I watch it?", p("Open the Plex app on your TV, phone or computer, and search for the movie’s name. If it isn’t there yet, it has already been requested and is usually there within a few hours.")),
      topic("How does a week work?", h("ol", { className: "steps" },
        h("li", {}, `${when(v, r.times.open).split(" at ")[0]} night: the next person’s turn to pick opens. If they haven’t picked by ${when(v, r.times.autoPick)}, the app picks.`),
        h("li", {}, `By ${when(v, r.times.scores)}: watch it and rate it. Ratings stay secret until then.`),
        h("li", {}, "Sunday night: the group score comes out. Read the mystery reviews, reply and react, and vote for your favorite."),
        h("li", {}, `${when(v, r.times.reveal)}: find out who wrote what, and who won.`),
        h("li", {}, "The next pick opens Sunday night, so you can watch it while you vote on the last one."))),
      topic("How do I rate a movie?", p("Open This Week and tap “I’ve watched it: rate it”. Choose your stars (tap the left side of a star for a half star), then tap Save. The guess and the review are optional. You can change your rating until Sunday night."), p("For older movies, open the Movies tab and tap the movie.")),
      topic("I watched it late. Can I still review it?", p("Yes, any time! Open the Movies tab and tap the movie. Late ratings don’t earn points, change the group score or count toward the raffle.")),
      topic("How do I earn points?", h("ul", { className: "steps" },
        h("li", {}, `${plural(points.rate, "point")} for rating the movie by Sunday night`),
        h("li", {}, `${plural(points.guess, "point")} for the closest guess of the group score. Ties all get it, and at least ${guessMinRaters} people have to rate the movie.`),
        h("li", {}, `${plural(points.vote, "point")} for voting for your favorite review`),
        h("li", {}, `${plural(points.win, "point")} if your review gets the most votes. In a tie the points are split and rounded up: two winners get ${Math.ceil(points.win / 2)} each, three or more get ${Math.ceil(points.win / 3)} each.`))),
      topic("How does the raffle work?", p(`A season is one turn for everyone. Each point is one raffle ticket, and you need to rate at least ${v.season.minRatings} movies on time to be in the drawing. The winner gets the Golden Ticket. Whoever has the most points gets the crown.`)),
      topic("What’s a Golden Ticket?", p("On one of your turns, you can skip the choices and pick any movie, as long as the club hasn’t had it before. It doesn’t expire.")),
      topic("How do I pick the movie on my turn?", p("You choose between A and B five times, seeing only the type of movie. Then you see one movie for each type you kept, and you pick one. You can swap one of the five movies."), p("Your choices are saved as you go, so you can stop and come back.")),
      topic("Why can’t I see who wrote a review?", p("Names stay hidden while people vote, so the best review wins. You can still reply and react. Replies from the review’s writer are signed “The reviewer” until Friday’s reveal.")),
      topic("How do I get notifications on my phone?", p("Open Profile and scroll down to “Notifications on this device”."), p("On an iPhone, first tap Share, then “Add to Home Screen”. Open the club from your home screen before turning them on."))),
    section(h3("Still stuck?"), p("Send a message and you’ll get a reply right here."), h("div", { className: "stack" }, go("Message the admin", v.admin ? "admin" : "messages"))),
  ];
}

// ---------- notifications ----------
export function alerts({ v }) {
  return [
    back("This Week", "home"), h2("Notifications"),
    section(v.inbox.length ? v.inbox.map((n) => h("a", { className: `row-link note ${n.read ? "" : "new"}`, href: `#/${n.route}` },
      h("span", { className: "grow" }, h("b", { textContent: n.title }), h("span", { textContent: n.body }), h("small", { className: "muted", textContent: happened(v, n.at) })),
      n.read ? null : h("span", { className: "badge", textContent: "New" }))) : p("Nothing yet. Anything you’re notified about will also be listed here.")),
  ];
}

// ---------- messages ----------
const drafts = {};

function thread(app, messages, mineIsAdmin, to) {
  const { v } = app;
  const key = `${v.me.id}-${to ?? "me"}`;
  const box = h("textarea", { rows: 2, maxLength: 2000, placeholder: "Type your message…", ariaLabel: "Your message", value: drafts[key] ?? "" });
  box.oninput = () => { drafts[key] = box.value; };
  const send = button("Send", async () => {
    if (!box.value.trim()) return box.focus();
    const text = box.value;
    delete drafts[key];
    if (!(await app.act("sendMessage", to ? { text, to } : { text }))) drafts[key] = text;
  });
  return section(
    h("div", { className: "chat" }, messages.length ? messages.map((m) => h("div", { className: `bubble ${m.fromAdmin === mineIsAdmin ? "mine" : ""}` },
      h("b", { textContent: nameOf(v, m.by) }), p(m.text), h("small", { textContent: happened(v, m.at) })))
      : p(mineIsAdmin ? "No messages yet." : "Questions, ideas, something not working? Write it here. Only you and the admin can see it.", "muted")),
    box, h("div", { className: "stack" }, send));
}

export function messages(app) {
  return [back("Profile", "profile"), h2("Message the admin"), thread(app, app.v.messages, false)];
}

export function admin(app, id) {
  const { v } = app;
  if (!v.admin) return [back("Profile", "profile"), h2("Admin"), section(p("This page is only for the admin."))];
  if (id) {
    if (!v.members[id]) return [back("Admin", "admin"), h2("Not found")];
    return [back("Admin", "admin"), h2(v.members[id].name), thread(app, v.admin.threads.find((t) => t.id === id)?.messages ?? [], true, id)];
  }
  const arrived = async (x) => {
    const yes = await dialog({
      title: `Is ${x.title} on Plex?`, body: [p("This stops the hourly checks and alerts.")],
      buttons: [["Yes, it’s there", true], ["Not yet", null, "ghost"]],
    });
    if (yes) await app.act("markOnPlex", { roundId: x.roundId });
  };
  return [
    back("Profile", "profile"), h2("Admin"),
    section(h3("Messages"), v.admin.threads.length ? v.admin.threads.map((t) => h("a", { className: "row-link", href: `#/admin/${t.id}` }, avatar(v, t.id),
      h("span", { className: "grow" }, h("b", { textContent: nameOf(v, t.id) }), h("span", { className: "muted clip", textContent: t.messages.at(-1).text })),
      t.unread ? h("span", { className: "badge", textContent: t.unread }) : null)) : p("No messages yet.", "muted")),
    section(h3("Movies on Plex"), p("If a movie is missing, it’s requested and checked every hour. You’re told after 3 hours, then once a day, until ratings close.", "hint"),
      v.admin.plex.length ? v.admin.plex.map((x) => h("div", { className: "person-row" },
        h("span", { className: "grow" }, h("b", { textContent: x.title }), h("span", { className: x.status === "available" ? "muted" : "gold", textContent: x.status === "available" ? "On Plex ✓" : x.status === "failed" ? "The request failed" : "Requested, but not there yet" }),
          x.checkedAt ? h("small", { className: "muted", textContent: `Last checked ${happened(v, x.checkedAt)}` }) : null),
        x.status === "available" ? null : button("It’s there now", () => arrived(x), "ghost small"))) : p("Nothing to check right now.", "muted")),
  ];
}

// The club app: tabs, moving between screens, and saving what people do.
// Practice mode (the default for now) runs the rules in this browser; club.html?live talks to the server
// (live.js). Both give the screens the same view(), act() and searchFilms().
import { h, sidewaysScroll, restoreSideways } from "../dom.js";
import * as api from "../supabase.js";
import { registerServiceWorker } from "../push.js";
import { makePractice, PRACTICE_GIFS } from "./practice.js";
import { makeInfo } from "./movie-info.js";
import { makeLive } from "./live.js";
import { home, movies, wall } from "./ui/week.js";
import { pick, ticket } from "./ui/pick.js";
import { movie, movieMoment } from "./ui/movie.js";
import { rate } from "./ui/rate.js";
import { standings, stats, profile, season, seasonMoment } from "./ui/me.js";
import { help, alerts, messages } from "./ui/help.js";
import { admin } from "./ui/admin.js";
import { wrapped } from "./ui/wrapped.js";
import { badgeReveal } from "./ui/fx.js";
import { notificationsCard } from "../notifications.js";
import { practiceBar, showOnDevice, deviceAlerts } from "./ui/practice-bar.js";
import { icon, p, h2, section, toast, dialog, local, go } from "./ui/parts.js";

const TABS = [["home", "This Week", "week"], ["movies", "Movies", "movies"], ["standings", "Standings", "standings"], ["stats", "My Stats", "stats"], ["profile", "Profile", "profile"]];
// screen: [draw, the tab it belongs to, an animation to play after it's shown]
const SCREENS = {
  home: [home, "home"], movies: [movies, "movies"], wall: [wall, "movies"], wrapped: [wrapped, "standings"], standings: [standings, "standings"], stats: [stats, "stats"], profile: [profile, "profile"],
  pick: [pick, "home"], ticket: [ticket, "home"], rate: [rate, "home"], movie: [movie, "movies", movieMoment], season: [season, "standings", seasonMoment],
  help: [help, null], alerts: [alerts, null], messages: [messages, "profile"], admin: [admin, "profile"],
};

const main = document.getElementById("app");
// Background redraws wait while someone is typing, has a pop-up open, or is watching a trailer.
const busy = () => main.contains(document.activeElement?.closest("input, textarea, select")) || document.querySelector("dialog[open]") || main.querySelector(".playing");
const nav = document.getElementById("tabs");
const top = document.getElementById("top");

const app = {
  client: null, v: null, toast,
  info: () => null,
  // Does something, then redraws. Returns false (and says why) if it wasn't allowed. quiet: the caller redraws.
  async act(name, args, { quiet = false } = {}) {
    try {
      const sent = await app.client.act(name, args);
      app.v = app.client.view();
      if (!quiet) render();
      app.deliver(sent);
      return true;
    } catch (e) {
      toast("That didn’t work", e.message);
      return false;
    }
  },
  // New notifications for this person: a message on screen, and one on the device if it's turned on.
  deliver(sent) {
    for (const note of sent.slice(-3)) toast(note.title, note.body, note.route);
    for (const note of sent) showOnDevice(note);
  },
  render: () => render(),
  celebrate: () => celebrate(),
  deviceAlerts: () => deviceAlerts(app),
};

function route() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, "").split("/");
  return Object.hasOwn(SCREENS, name) ? { name, arg: rest.join("/") || undefined } : { name: "home" };
}

let last = null; // what's on screen, so a redraw of the same screen keeps its scroll position

function render() {
  const { name, arg } = route();
  const [draw, tab, moment] = SCREENS[name];
  app.v = app.client.view();
  const here = `${name}/${arg ?? ""}`;
  const moved = here !== last;
  last = here;
  const y = window.scrollY;
  const sideways = moved ? [] : sidewaysScroll(main);

  main.dataset.screen = name; // lets the wide-screen layout treat screens differently
  main.replaceChildren(...draw(app, arg).flat().filter(Boolean));
  restoreSideways(main, sideways);
  drawChrome(tab, name);
  // After whatever opened this screen has had a chance to show its own pop-up.
  setTimeout(celebrate, 400);
  if (!moved) { window.scrollTo(0, y); return; }
  window.scrollTo(0, 0);
  main.querySelector("h2")?.focus({ preventScroll: true });
  // Opening a page counts as reading it. The badge updates, but "New" labels stay until the next visit.
  if (name === "alerts" && app.v.unread) markRead("readInbox", {}, name, tab);
  if (name === "messages") markRead("readMessages", {}, name, tab);
  if (name === "admin" && app.v.members[arg] && app.v.admin) markRead("readMessages", { thread: arg }, name, tab);
  if (moment && !document.querySelector("dialog[open]")) moment(app, arg);
}

// Celebrates badges this device hasn't shown yet. Waits its turn if another pop-up is open.
async function celebrate() {
  const { v } = app;
  if (!v || document.querySelector("dialog[open]")) return;
  const key = `badges-seen-${v.me.id}`;
  const seen = new Set(local.get(key) ?? []);
  const id = (b) => `${b.label}:${b.tier}`;
  const fresh = v.badges.filter((b) => b.got && b.tier && !seen.has(id(b)));
  if (!fresh.length) return;
  local.set(key, [...seen, ...fresh.map(id)]);
  await badgeReveal(fresh);
}

async function markRead(action, args, name, tab) {
  if (await app.act(action, args, { quiet: true })) drawChrome(tab, name);
}

function drawChrome(tab, name) {
  const { v } = app;
  const headerLink = (label, to, iconName, count) => h("a", { href: `#/${to}`, className: "head-link", ariaCurrent: name === to ? "page" : null, ariaLabel: count ? `${label}, ${count} new` : label },
    icon(iconName), h("span", { textContent: label }), count ? h("span", { className: "badge", textContent: count > 9 ? "9+" : count }) : null);
  top.replaceChildren(
    ...(app.client.practice ? [practiceBar(app)] : []),
    h("div", { className: "head curtain" }, headerLink("Help", "help", "help"),
      h("a", { href: "#/home", ariaLabel: "Hobson Movie Club, This Week" }, h("img", { src: "img/logo-round.png", alt: "", width: 64, height: 64 })),
      headerLink("Alerts", "alerts", "alerts", v.unread)));

  const waiting = v.todos.length;
  const unreadMessages = v.admin ? v.admin.threads.reduce((n, t) => n + t.unread, 0) : v.messages.filter((m) => m.fromAdmin && !m.seen).length;
  const counts = { home: waiting, profile: unreadMessages };
  nav.replaceChildren(...TABS.map(([to, label, iconName]) => h("a", { href: `#/${to}`, className: tab === to ? "on" : "", ariaCurrent: name === to ? "page" : null },
    icon(iconName), h("span", { textContent: label }), counts[to] ? h("span", { className: "badge", ariaLabel: `${counts[to]} to do`, textContent: counts[to] }) : null)));
  nav.hidden = false;
}

async function welcome() {
  if (local.get("welcomed")) return;
  const steps = [
    ["Welcome to the club! 🎬", "Every week, one of us picks a movie. We all watch it, rate it, and see what everyone thought."],
    ["Not sure what to do?", "This Week always shows your next step at the top, with this week’s movie right below it."],
    ["Need a hand?", "Tap Help at the top of any screen. You can send a message to the admin from there, too."],
  ];
  for (const [i, [title, body]] of steps.entries()) {
    const next = await dialog({ title, body: [p(body)], buttons: [[i < steps.length - 1 ? "Next" : "Got it", true], ...(i < steps.length - 1 ? [["Skip", null, "link"]] : [])] });
    if (!next) break;
  }
  local.set("welcomed", true);
  celebrate();
}

// This computer, or another device on the same home Wi-Fi.
const isLocal = /^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(location.hostname);

// The real club (club.html). Practice mode is club.html?practice (admins only).
async function startLive() {
  let session = null;
  try { session = (await api.sessionFromLink()) ?? api.loadSession(); } catch { /* signed out */ }
  if (!session) {
    main.replaceChildren(h2("Please sign in"), section(p("Sign in first, then come back here."), h("a", { className: "btn", href: "./", textContent: "Go to sign in" })));
    return;
  }
  let live;
  try { live = await makeLive(session); } catch (e) {
    // An expired sign-in: start over at the front door rather than showing an error.
    if (e.status === 401 || e.status === 403) { api.signOut(); location.replace("./"); return; }
    throw e;
  }
  if (!live.client) return notYet(live);
  app.client = live.client;
  // Cast and trailers (live movies already come with their posters), looked up when a movie is shown.
  app.info = makeInfo({ session: live.client.session(), onReady: () => { if (!busy()) render(); } });
  // The real "turn on notifications" card (the practice one only pretends), filled in when it's ready.
  app.deviceAlerts = () => { const box = h("div"); notificationsCard().then((card) => card && box.append(card)).catch(() => {}); return box; };
  registerServiceWorker();
  window.addEventListener("hashchange", render);
  // Pick up what others did: when the app comes back on screen, and every two minutes while it's open.
  const catchUp = async () => {
    if (document.visibilityState === "visible" && !busy() && await app.client.refresh().catch(() => false)) render();
  };
  document.addEventListener("visibilitychange", catchUp);
  setInterval(catchUp, 120e3);
  render();
  await welcome();
}

// Before the club starts: admins choose who's in and start it; everyone else is told to hang tight.
async function notYet(live) {
  if (live.started) {
    main.replaceChildren(h2("Almost there"), section(p("You’re not in the club yet. Send the admin a message and they’ll add you.")));
    return;
  }
  if (!live.admin) {
    main.replaceChildren(h2("Coming soon"), section(p("The movie club hasn’t started yet. You’ll get a notification when it does!")));
    return;
  }
  const { data: people } = await api.rest(live.session, "members?select=user_id,display_name,email&order=display_name");
  const boxes = people.map((m) => h("label", { className: "check-row" }, h("input", { type: "checkbox", checked: true, value: m.user_id }), h("span", { textContent: m.display_name || m.email })));
  const error = h("p", { className: "error", role: "alert" });
  const startButton = h("button", { type: "button", className: "btn", textContent: "Start the club", onclick: async () => {
    const memberIds = boxes.map((b) => b.querySelector("input")).filter((i) => i.checked).map((i) => i.value);
    startButton.disabled = true;
    try {
      await live.call({ op: "setup", memberIds });
      location.reload();
    } catch (e) { error.textContent = e.message; startButton.disabled = false; }
  } });
  main.replaceChildren(h2("Start the movie club"), section(
    p("Choose who’s in. The first picker is chosen at random and gets a notification straight away. You can add people later."),
    ...boxes, error, startButton));
}

async function start() {
  if (!new URLSearchParams(location.search).has("practice")) return startLive();
  let session = api.loadSession();
  if (!isLocal) {
    // Practice holds no real data. This only keeps other members from wandering into it by accident.
    let allowed = false;
    try {
      const r = session && await api.rest(session, "admins?select=user_id");
      allowed = Boolean(r?.data.length);
      session = r?.session ?? session;
    } catch { /* not signed in, or not an admin */ }
    if (!allowed) {
      main.replaceChildren(h2("Practice mode"), section(p("This page is only for the admin right now."), h("a", { className: "btn", href: "./", textContent: "Go to the club" })));
      return;
    }
  }
  let storage = null;
  try { storage = window.localStorage; } catch { /* practice just won't be remembered */ }
  app.client = { ...makePractice({ storage }), sampleGifs: PRACTICE_GIFS };
  // Only if you're signed in: real posters, cast and trailers for the practice movies.
  app.info = makeInfo({ session, onReady: () => { if (!busy()) render(); } });
  registerServiceWorker();
  window.addEventListener("hashchange", render);
  render();
  await welcome();
}

start().catch((e) => {
  console.error(e);
  main.replaceChildren(h2("Something went wrong"), section(p("The app couldn’t start. Try reloading the page."), p(e.message, "hint"), go("Try again", "home")));
});

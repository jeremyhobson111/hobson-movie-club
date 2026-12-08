// Admin screens inside the club: a home with what needs attention and a tile for each area. The tools
// themselves are the ones from the old admin page, loaded only when an admin opens them.
import { h } from "../../dom.js";
import { p, h2, h3, section, button, back, dialog, avatar, nameOf, happened, plural } from "./parts.js";
import { thread } from "./help.js";

const AREAS = {
  messages: ["✉️", "Messages", "From members"],
  people: ["👥", "People", "Invite, rename, link Plex"],
  plex: ["🎞️", "Plex", "On Plex checks and activity"],
  notifications: ["🔔", "Notifications", "Send a test, see history"],
  club: ["⚙️", "Club", "Movie list, favorites, practice"],
  survey: ["📊", "Survey", "Everyone’s answers"],
};

export function admin(app, id) {
  const { v } = app;
  if (!v.admin) return [back("Profile", "profile"), h2("Admin"), section(p("This page is only for the admin."))];
  if (!id) { built = null; return hub(v); }
  if (Object.hasOwn(AREAS, id)) {
    const extra = id === "messages" ? [messages(v)] : [id === "plex" ? checks(app) : null, tools(app, id)];
    return [back("Admin", "admin"), h2(AREAS[id][1]), ...extra];
  }
  if (!v.members[id]) return [back("Admin", "admin"), h2("Not found")];
  return [back("Messages", "admin/messages"), h2(v.members[id].name), thread(app, v.admin.threads.find((t) => t.id === id)?.messages ?? [], true, id)];
}

const unread = (v) => v.admin.threads.reduce((n, t) => n + t.unread, 0);
const missing = (v) => v.admin.plex.filter((x) => x.status !== "available");
const row = (text, label, route) => h("a", { className: "row-link", href: `#/${route}` }, h("span", { className: "grow", textContent: text }), h("b", { className: "gold", textContent: `${label} ›` }));

function hub(v) {
  const waiting = [
    unread(v) ? row(plural(unread(v), "new message"), "Reply", "admin/messages") : null,
    ...missing(v).map((x) => row(`${x.title} isn’t on Plex yet`, "Check", "admin/plex")),
  ].filter(Boolean);
  const counts = { messages: unread(v), plex: missing(v).length };
  return [
    back("Profile", "profile"), h2("Admin"),
    h("section", { className: `next-step ${waiting.length ? "" : "done"}` }, h("small", { textContent: "Needs you" }), waiting.length ? waiting : h3("All caught up ✓")),
    h("nav", { className: "admin-hub", ariaLabel: "Admin areas" }, Object.entries(AREAS).map(([key, [icon, title, line]]) => h("a", { className: "admin-tile", href: `#/admin/${key}` },
      h("span", { className: "tile-icon", ariaHidden: "true", textContent: icon }), h("b", { textContent: title }), h("small", { textContent: line }),
      counts[key] ? h("span", { className: "badge", textContent: counts[key] }) : null))),
  ];
}

function messages(v) {
  return section(v.admin.threads.length ? v.admin.threads.map((t) => h("a", { className: "row-link", href: `#/admin/${t.id}` }, avatar(v, t.id),
    h("span", { className: "grow" }, h("b", { textContent: nameOf(v, t.id) }), h("span", { className: "muted clip", textContent: t.messages.at(-1).text })),
    t.unread ? h("span", { className: "badge", textContent: t.unread }) : null)) : p("No messages yet.", "muted"));
}

function checks(app) {
  const { v } = app;
  const arrived = async (x) => {
    const yes = await dialog({
      title: `Is ${x.title} on Plex?`, body: [p("This stops the hourly checks and alerts.")],
      buttons: [["Yes, it’s there", true], ["Not yet", null, "ghost"]],
    });
    if (yes) await app.act("markOnPlex", { roundId: x.roundId });
  };
  return section(h3("Movies on Plex"), p("If a movie is missing, it’s requested and checked every hour. You’re told after 3 hours, then once a day, until ratings close.", "hint"),
    v.admin.plex.length ? v.admin.plex.map((x) => h("div", { className: "person-row" },
      h("span", { className: "grow" }, h("b", { textContent: x.title }), h("span", { className: x.status === "available" ? "muted" : "gold", textContent: x.status === "available" ? "On Plex ✓" : x.status === "failed" ? "The request failed" : "Requested, but not there yet" }),
        x.checkedAt ? h("small", { className: "muted", textContent: `Last checked ${happened(v, x.checkedAt)}` }) : null),
      x.status === "available" ? null : button("It’s there now", () => arrived(x), "ghost small"))) : p("Nothing to check right now.", "muted"));
}

// The screen is redrawn whenever the club changes; keeping what was built means typing isn't lost.
// Going back to the Admin home throws it away, so the next visit loads fresh.
let built = null;
function tools(app, area) {
  if (built?.area === area) return built.box;
  const box = h("div", { className: "admin-page" }, p("Loading…", "muted"));
  built = { area, box };
  load(app, area).then((nodes) => box.replaceChildren(...nodes))
    .catch(() => { box.replaceChildren(p("Couldn’t load this. Go back and try again.", "error")); });
  return box;
}

async function load(app, area) {
  const { realStore, mockStore, resultsView, activityView } = await import("../../admin-views.js");
  // Practice mode only ever sees made-up people.
  const store = app.client.practice ? mockStore() : realStore(app.client.session());
  const data = await store.load();
  if (area === "people") return [(await import("../../admin-people.js")).peopleView(store, data)];
  if (area === "plex") return [h3("Recent activity"), activityView(store, data)];
  if (area === "notifications") return [(await import("../../admin-notify.js")).notificationsView(store, data)];
  if (area === "club") return [(await import("../../admin-club.js")).clubView(store, data)];
  return [resultsView(data.survey)];
}

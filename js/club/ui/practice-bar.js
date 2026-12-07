// The bar across the top in practice mode: the pretend clock, and controls to move it and switch people.
import { h } from "../../dom.js";
import { p, h3, button, when, dateOf, dialog, toast } from "./parts.js";
import { PLEX_MODES } from "../practice.js";
import { pushSupport, browserFacts, registerServiceWorker } from "../../push.js";

const EVENT_NAMES = {
  open: "Sunday night: the next picker’s turn opens", pickNudge: "Monday evening: reminder to pick", autoPick: "Tuesday evening: the app picks if nobody has",
  rateNudge: "Saturday: reminder to rate", lastCall: "Sunday afternoon: last call", scores: "Sunday night: score and voting",
  voteNudge: "Thursday: reminder to vote", reveal: "Friday evening: the big reveal",
};

export function practiceBar(app) {
  const { controls } = app.client;
  const { now, me } = controls.info();
  const open = h("button", { type: "button", className: "practice-bar", onclick: () => openControls(app) },
    h("b", { textContent: "Practice" }), h("span", { textContent: `${dateOf(app.v, now)}, ${when(app.v, now).replace(" at ", " ")} · ${app.v.members[me].name}` }), h("span", { className: "open", textContent: "Controls" }));
  return open;
}

function openControls(app) {
  const { client } = app;
  const { controls } = client;
  const box = h("dialog", { className: "sheet", ariaLabel: "Practice controls" });
  const close = () => { box.close(); box.remove(); };
  box.oncancel = (e) => { e.preventDefault(); close(); };
  const run = (label, fn, className = "ghost") => button(label, async () => {
    close();
    // Let the sheet close first: skipping a whole season takes a moment.
    await new Promise((done) => setTimeout(done, 30));
    try { const sent = fn(); app.render(); app.deliver(sent ?? []); } catch (e) { toast("That didn’t work", e.message); }
  }, className);
  const info = controls.info();

  const who = h("select", { onchange: () => { controls.viewAs(who.value); close(); location.hash = "#/home"; app.render(); } },
    Object.values(app.v.members).map((m) => h("option", { value: m.id, textContent: m.id === "sam" ? `${m.name} (you, the admin)` : m.name, selected: m.id === info.me })));
  const plex = h("select", { onchange: () => app.deliver(controls.setPlex(plex.value)) },
    Object.entries(PLEX_MODES).map(([k, label]) => h("option", { value: k, textContent: label, selected: k === info.plexMode })));

  box.append(
    h3("Practice controls"),
    p("Everything here is pretend, and it’s only saved in this browser. The other members act on their own. Sam, and whoever you’re viewing as, won’t do anything until you do.", "hint"),
    h("div", { className: "stack" }, run(`Skip ahead to ${EVENT_NAMES[info.next.name]}`, controls.next, "")),
    h("div", { className: "stack" }, run("Pretend Plex says I finished this week’s movie", controls.finishWatching)),
    h("label", {}, "See the app as", who),
    h("label", {}, "When a movie isn’t on Plex", plex),
    h("h4", { textContent: "Jump further" }),
    p("These play everyone’s part for you, including yours.", "hint"),
    h("div", { className: "stack" },
      run("Jump to my next turn to pick", controls.toMyTurn),
      run("Jump to the end of the season (raffle)", controls.toSeasonEnd),
      run("Jump past New Year (year Wrapped)", controls.toNewYear),
      run("Give me a Golden Ticket", controls.giveTicket),
      button("Start practice over", async () => {
        close();
        const yes = await dialog({ title: "Start practice over?", body: [p("This erases everything in practice mode. The real club isn’t affected.")], buttons: [["Yes, start over", true], ["Cancel", null, "ghost"]] });
        if (!yes) return;
        controls.reset();
        forgetMoments();
        location.hash = "#/home";
        app.render();
      }, "ghost"),
      button("Close", close, "link")));
  document.body.append(box);
  box.showModal();
}

// So the animations play again after starting over.
function forgetMoments() {
  try {
    for (const key of Object.keys(localStorage)) if (/^hmc-(seen|curtain|draft|spoilers|pick-started)-/.test(key)) localStorage.removeItem(key);
  } catch { /* nothing saved */ }
}

// ---------- practice notifications: shown by this device itself, with no server involved ----------
export async function showOnDevice(note) {
  if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(`Practice: ${note.title}`, { body: note.body, icon: "img/icon-192.png", tag: note.id, data: { url: `club.html#/${note.route}` } });
  } catch { /* the in-app message and the Notifications page still show it */ }
}

export function deviceAlerts(app) {
  const box = h("section", { className: "card" });
  const draw = () => {
    const support = pushSupport(browserFacts());
    const on = support === "available" && Notification.permission === "granted";
    const body = {
      "install-first": [p("On an iPhone or iPad: tap Share, choose “Add to Home Screen”, then open the club from your home screen and come back here.")],
      unsupported: [p("This browser can’t show notifications here. They need Chrome, and either the real website or “localhost” on this computer.")],
      blocked: [p("Notifications are blocked for this site. Allow them in your browser’s settings, then reload the page.")],
      available: on
        ? [p("On. Practice notifications will pop up on this device as you move the clock."), button("Send me a test", () => showOnDevice({ id: `test-${Date.now()}`, title: "It works!", body: "Tap me to open the club.", route: "home" }), "ghost")]
        : [p("See practice notifications pop up on this device. Only this device gets them."), button("Turn on notifications", async () => { await registerServiceWorker(); await Notification.requestPermission(); draw(); })],
    }[support];
    box.replaceChildren(h3("Notifications on this device"), ...body);
  };
  draw();
  return box;
}

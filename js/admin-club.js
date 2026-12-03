// Admin page: Club tab. Movie list progress, starting the club, adding people to it, and links to the club and
// to practice mode. Everything goes through the `club` function, which checks the caller is an admin.
import { h } from "./dom.js";
import { memberRows } from "./members.js";

const card = (...kids) => h("section", { className: "card" }, ...kids);
const title = (t) => h("p", { className: "q-title", textContent: t });
const hint = (t) => h("p", { className: "hint", textContent: t });

function filmsCard(status) {
  const short = status.categories.filter((c) => c.count < c.needed);
  return card(
    title("Movie list"),
    h("p", { className: "q-meta", textContent: `${status.films.toLocaleString()} movies so far. About 35 more are added every hour until the list is full (around 2,000).` }),
    h("ul", { className: "cat-list" }, status.categories.map((c) => h("li", { className: c.count >= c.needed ? "ok" : "short" },
      h("span", { textContent: `${c.icon} ${c.label}` }),
      h("span", { className: "n", textContent: c.count >= c.needed ? `✓ ${c.count}` : `${c.count} of ${c.needed}` })))),
    hint(short.length ? `${short.length} ${short.length === 1 ? "category needs" : "categories need"} more movies. Until then they just won’t be offered in the draw.` : "Every category has enough movies."));
}

function startCard(store, data, status, done) {
  const rows = memberRows(data.members, data.survey, data.plex);
  const boxes = rows.map((r) => h("label", { className: "check-row" }, h("input", { type: "checkbox", checked: true, value: r.member.user_id }), h("span", { textContent: r.label })));
  const msg = h("p", { className: "hint" });
  const go = h("button", { type: "button", textContent: "Start the club" });
  go.onclick = async () => {
    const memberIds = boxes.map((b) => b.querySelector("input")).filter((i) => i.checked).map((i) => i.value);
    if (!memberIds.length) { msg.textContent = "Choose at least one person."; return; }
    if (!confirm(`Start the club with ${memberIds.length} ${memberIds.length === 1 ? "person" : "people"}? The first picker is chosen at random and gets a notification straight away.`)) return;
    go.disabled = true;
    msg.className = "hint";
    msg.textContent = "Starting…";
    try { await store.clubSetup(memberIds); done(); } catch (e) { msg.className = "error"; msg.textContent = e.message; go.disabled = false; }
  };
  const ready = status.films >= 50;
  if (!ready) go.disabled = true;
  return card(title("Start the club"),
    hint(ready ? "Choose who’s in. You can add people later." : "The movie list needs at least 50 movies before the club can start."),
    ...boxes, go, msg);
}

function runningCard(store, data, status, done) {
  const rows = memberRows(data.members, data.survey, data.plex).filter((r) => !status.members.includes(r.member.user_id));
  const msg = h("p", { className: "hint" });
  const adds = rows.map((r) => {
    const b = h("button", { type: "button", className: "ghost small", textContent: "Add to the club" });
    b.onclick = async () => {
      b.disabled = true;
      try { await store.clubAdd(r.member.user_id); done(); } catch (e) { msg.className = "error"; msg.textContent = e.message; b.disabled = false; }
    };
    return h("div", { className: "plex-row" }, h("span", { textContent: r.label }), b);
  });
  return card(title(`The club is running · Season ${status.season}`),
    h("p", { className: "q-meta", textContent: `${status.members.length} ${status.members.length === 1 ? "member" : "members"}. Someone added mid-season gets that season’s last turn.` }),
    ...(adds.length ? [hint("Not in the club yet:"), ...adds] : [hint("Every member is in the club.")]), msg,
    h("a", { className: "btn", href: "club.html?live", textContent: "Open the club" }));
}

const practiceCard = () => card(title("Practice mode"),
  hint("A pretend club with made-up members and a clock you control, for trying things out. It only lives in this browser and never touches the real club. Only admins can open it."),
  h("a", { className: "btn ghost", href: "club.html", textContent: "Open practice" }));

export function clubView(store, data) {
  const box = h("div", {}, h("p", { className: "muted", textContent: "Loading…" }));
  const draw = () => store.clubStatus().then((status) => {
    box.replaceChildren(
      status.started ? runningCard(store, data, status, draw) : startCard(store, data, status, draw),
      filmsCard(status), practiceCard());
  }).catch((e) => box.replaceChildren(card(h("p", { className: "error", textContent: `Couldn’t load the club: ${e.message}` })), practiceCard()));
  draw();
  return box;
}

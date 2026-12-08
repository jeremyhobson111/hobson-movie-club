// Admin page (owner only). The page only decides what to SHOW; the real protection is in the
// database: only people listed in the `admins` table can read other people's rows or change anything here.
import { h } from "./dom.js";
import * as api from "./supabase.js";
import { peopleView } from "./admin-people.js";
import { notificationsView } from "./admin-notify.js";
import { clubView } from "./admin-club.js";
import { tabRow, realStore, mockStore, resultsView, activityView } from "./admin-views.js";

const app = document.getElementById("app");
const mock = new URLSearchParams(location.search).has("mock");

const card = (...kids) => h("section", { className: "card" }, ...kids);
const notAllowed = () => app.replaceChildren(card(h("p", { textContent: "Not authorized." })));

// ---------- page ----------
function showAdmin(store, data) {
  let section = "results";
  const tabs = h("div");
  const body = h("div");
  const views = {
    results: () => resultsView(data.survey),
    members: () => peopleView(store, data),
    activity: () => activityView(store, data),
    notifications: () => notificationsView(store, data),
    club: () => clubView(store, data),
  };
  const draw = () => {
    tabs.replaceChildren(tabRow([["results", "Survey results"], ["members", "People"], ["activity", "Plex activity"], ["notifications", "Notifications"], ["club", "Club"]], section, (k) => { section = k; draw(); }));
    body.replaceChildren(views[section]());
  };
  draw();
  app.replaceChildren(
    h("h2", { textContent: "Admin" }),
    h("p", { className: "hint", textContent: mock ? "Sample data only." : "Only you can see this page's data." }),
    tabs, body);
}

(async () => {
  if (mock) { const s = mockStore(); return showAdmin(s, await s.load()); }
  let session;
  try { session = (await api.sessionFromLink()) ?? api.loadSession(); } catch { session = null; }
  if (!session) {
    app.replaceChildren(card(h("p", { textContent: "Please sign in first, then come back to this page." }), h("a", { href: "./", textContent: "Go to sign in" })));
    return;
  }
  try {
    // Non-admins get an empty list (row-level security); a missing table or any error is treated the same.
    const me = await api.rest(session, "admins?select=user_id");
    session = me.session;
    if (!me.data?.length) return notAllowed();
    const store = realStore(session);
    showAdmin(store, await store.load());
  } catch {
    notAllowed();
  }
})();

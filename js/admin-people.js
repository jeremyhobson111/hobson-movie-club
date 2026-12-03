// Admin page: People tab. One card per person with everything about them: Plex accounts, club membership,
// notifications and survey. Plex accounts are suggested from Seerr (matched by email), and can still be typed in.
import { h } from "./dom.js";
import { memberRows, suggestLinks, accountChoices, cleanPlexName, cleanPlexId, plexErrorMessage } from "./members.js";

const card = (...kids) => h("section", { className: "card" }, ...kids);
const small = (textContent, onclick, extra = {}) => h("button", { type: "button", className: "ghost small", textContent, onclick, ...extra });
const tag = (textContent, on) => h("span", { className: on ? "tag on" : "tag", textContent });

// Links a Seerr/Plex account to a member and remembers it in `data`.
export async function linkAccount(store, data, memberId, { plexId, name }) {
  const row = await store.addPlex(memberId, { plex_name: name, plex_user_id: plexId, label: null });
  data.plex.push(row);
}

function inviteCard(store, reload) {
  const email = h("input", { type: "email", placeholder: "their email address", maxLength: 254, required: true, ariaLabel: "Email to invite" });
  const send = h("button", { type: "submit", className: "btn", textContent: "Send invite" });
  const msg = h("p", { className: "hint", role: "status" });
  const form = h("form", { className: "stack" }, email, send);
  form.onsubmit = async (e) => {
    e.preventDefault();
    msg.className = "hint";
    msg.textContent = "Sending…";
    send.disabled = true;
    try {
      const r = await store.invite(email.value);
      msg.textContent = `Invited ${r.email}. They can also go straight to the site and sign in with that email.`;
      email.value = "";
      await reload();
    } catch (err) {
      msg.className = "error";
      msg.textContent = err.message || "Couldn't send the invite.";
    }
    send.disabled = false;
  };
  return card(h("h3", { textContent: "Invite someone" }), form, msg);
}

// The easy way to add an account: choose it from everything Seerr and the Plex server know about.
function pickList(row, store, data, extra, run) {
  const choices = accountChoices(memberRows(data.members, data.survey, data.plex), row.member.user_id, extra.seerr, extra.events);
  if (!choices.length) return null;
  const pick = h("select", { ariaLabel: `Add a Plex account to ${row.label}` },
    h("option", { value: "", textContent: "Add a Plex account…" }),
    choices.map((u) => h("option", { value: String(u.plexId), textContent: u.linkedTo.length ? `${u.name} (also ${u.linkedTo.join(", ")})` : u.name })));
  pick.onchange = () => {
    const u = choices.find((c) => String(c.plexId) === pick.value);
    if (u) run(() => linkAccount(store, data, row.member.user_id, u));
  };
  return pick;
}

function addByHand(row, store, data, run, msg) {
  const id = h("input", { type: "text", inputMode: "numeric", placeholder: "Plex ID (numbers)", maxLength: 12, ariaLabel: "Plex ID" });
  const user = h("input", { type: "text", placeholder: "or Plex username", maxLength: 100, ariaLabel: "Plex username or display name" });
  const note = h("input", { type: "text", placeholder: "Note, e.g. partner's account (optional)", maxLength: 60, ariaLabel: "Note" });
  const form = h("form", { className: "stack" }, id, user, note, h("button", { type: "submit", className: "ghost small", textContent: "Link account" }));
  form.onsubmit = (e) => {
    e.preventDefault();
    const n = cleanPlexId(id.value);
    if (Number.isNaN(n)) { msg.textContent = "The Plex ID must be a whole number (digits only)."; return; }
    // With an ID the name is just a label, so a blank name is fine; without one the name is how alerts are matched.
    const name = cleanPlexName(user.value) ?? (n != null ? `Plex ID ${n}` : null);
    if (!name) { msg.textContent = "Enter a Plex ID or a Plex username."; return; }
    run(async () => data.plex.push(await store.addPlex(row.member.user_id, { plex_name: name, plex_user_id: n, label: note.value.trim() || null })));
  };
  return h("details", {}, h("summary", { textContent: "Not in the list? Type it in" }), form);
}

function personCard(row, store, data, extra, redraw) {
  const msg = h("p", { className: "error", role: "alert" });
  const run = async (fn) => { msg.textContent = ""; try { await fn(); redraw(); } catch (e) { msg.textContent = plexErrorMessage(e); } };
  const id = row.member.user_id;
  const devices = extra.subs?.filter((s) => s.user_id === id).length;
  const inClub = extra.club?.started ? extra.club.members.includes(id) : null;

  const rename = small("Rename", () => {
    const name = prompt("Display name for this member (leave empty to use their survey name or email):", row.member.display_name ?? "");
    if (name === null) return;
    run(async () => { const v = name.trim().slice(0, 60) || null; await store.renameMember(id, v); row.member.display_name = v; });
  });

  const accounts = row.plex.map((p) => h("div", { className: "person-row" },
    h("span", { className: "grow" },
      h("strong", { textContent: p.plex_name }),
      h("span", { className: "muted", textContent: [
        p.plex_user_id != null && p.plex_name !== `Plex ID ${p.plex_user_id}` ? `ID ${p.plex_user_id}` : null, p.label].filter(Boolean).join(" · ") }),
      p.sharedWith.length ? h("span", { className: "shared", textContent: `Shared with ${p.sharedWith.join(", ")}` }) : null),
    small("Remove", () => run(async () => { await store.removePlex(p.id); data.plex = data.plex.filter((x) => x.id !== p.id); }), { ariaLabel: `Remove ${p.plex_name}` })));

  const suggested = (extra.suggestions.get(id) ?? []).map((u) => h("div", { className: "suggest" },
    h("span", { className: "grow", textContent: `Seerr found Plex account “${u.name}” with their email.` }),
    small("Link it", () => run(() => linkAccount(store, data, id, u)), { ariaLabel: `Link ${u.name} to ${row.label}` })));

  return card(
    h("div", { className: "member-head" }, h("h3", { textContent: row.label }), rename),
    h("p", { className: "muted", textContent: row.member.email }),
    h("p", { className: "tags" },
      inClub === null ? null : tag(inClub ? "✓ In the club" : "Not in the club", inClub),
      devices === undefined ? null : tag(devices ? "✓ Notifications on" : "Notifications off", devices > 0),
      tag(row.answered ? "✓ Survey answered" : "No survey yet", row.answered)),
    inClub === false ? small("Add to the club", () => run(async () => { await store.clubAdd(id); extra.club.members.push(id); })) : null,
    ...(accounts.length ? accounts : [h("p", { className: "muted", textContent: "No Plex account linked yet." })]),
    ...suggested, pickList(row, store, data, extra, run), addByHand(row, store, data, run, msg), msg);
}

export function peopleView(store, data) {
  const box = h("div", {}, h("p", { className: "muted", textContent: "Loading…" }));
  const extra = { subs: undefined, club: null, seerr: [], events: [], seerrError: null, suggestions: new Map() };

  const redraw = () => {
    const rows = memberRows(data.members, data.survey, data.plex);
    const { suggestions, others } = suggestLinks(rows, extra.seerr);
    extra.suggestions = suggestions;
    const all = [...suggestions].flatMap(([memberId, users]) => users.map((u) => [memberId, u]));
    const msg = h("p", { className: "error", role: "alert" });
    const linkAll = h("button", { type: "button", className: "btn", textContent: `Link all ${all.length} matches`, onclick: async () => {
      linkAll.disabled = true;
      try { for (const [memberId, u] of all) await linkAccount(store, data, memberId, u); redraw(); } catch (e) { msg.textContent = plexErrorMessage(e); linkAll.disabled = false; }
    } });
    // replaceChildren would print a null as the word "null", so drop the empty ones.
    box.replaceChildren(...[
      inviteCard(store, reload),
      h("p", { className: "hint", textContent: `${rows.length} ${rows.length === 1 ? "person" : "people"}. Link every Plex account each person watches on. Two people who share one account each get it linked.` }),
      extra.seerrError ? h("p", { className: "hint", textContent: `Couldn't ask Seerr for Plex accounts (${extra.seerrError}). You can still add them by hand.` }) : null,
      all.length > 1 ? linkAll : null, msg,
      ...rows.map((r) => personCard(r, store, data, extra, redraw)),
      others.length ? card(h("h3", { textContent: "Plex accounts matching nobody" }),
        h("p", { className: "muted", textContent: "Seerr knows these, but no member has that email. Choose them from “Add a Plex account…” on the right person’s card." }),
        ...others.map((u) => h("div", { className: "person-row" }, h("span", { className: "grow" }, h("strong", { textContent: u.name }), h("span", { className: "muted", textContent: `ID ${u.plexId}` }))))) : null,
    ].filter(Boolean));
  };

  // Re-reads the member list after an invite.
  const reload = async () => { Object.assign(data, await store.load()); redraw(); };

  // Each extra is optional: if one can't be loaded, the page still works without it.
  Promise.all([
    store.loadPush().then((r) => { extra.subs = r.subs; }).catch(() => {}),
    store.clubStatus().then((r) => { extra.club = r; }).catch(() => {}),
    store.loadEvents().then((events) => { extra.events = events; }).catch(() => {}),
    store.plexUsers().then((users) => { extra.seerr = users; }).catch((e) => { extra.seerrError = e.message; }),
  ]).then(redraw);
  return box;
}

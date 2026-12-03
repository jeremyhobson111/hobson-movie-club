// The live club's connection to the server (DEC-017). Same three calls the screens already use with practice
// mode: view(), act() and searchFilms(). The server does the work and sends back only this person's view.
import { callFunction } from "../supabase.js";

// Returns { client } when there's a club to show, or { started, member, admin } when there isn't (yet).
export async function makeLive(session) {
  let v = null;
  const call = async (body) => {
    const r = await callFunction(session, "club", { method: "POST", body });
    session = r.session;
    return r.data;
  };

  const first = await call({ op: "view" });
  if (!first.view) return { ...first, session, call };
  v = first.view;
  // Profile pictures are fetched on their own (they rarely change and would bloat every view).
  let avatars = {};
  const loadAvatars = async () => { avatars = (await call({ op: "avatars" })).avatars ?? {}; };
  await loadAvatars().catch(() => {});

  const client = {
    practice: false,
    view: () => ({ ...v, avatars }),
    async setAvatar(image) { await call({ op: "setAvatar", image }); await loadAvatars(); },
    // The server sends phone notifications itself, so there's nothing for the page to deliver.
    async act(name, args) { v = (await call({ op: "act", name, args })).view; return []; },
    async searchFilms(q) { return (await call({ op: "search", q })).films; },
    // Picks up what others did (new reviews, the score coming out). Returns true if anything changed.
    async refresh() {
      const next = (await call({ op: "view" })).view;
      const before = JSON.stringify(avatars);
      await loadAvatars().catch(() => {});
      const changed = JSON.stringify(next) !== JSON.stringify(v) || JSON.stringify(avatars) !== before;
      v = next;
      return changed;
    },
    session: () => session,
  };
  return { client, session };
}

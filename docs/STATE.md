# Current state
**Last updated:** 2026-12-02
**Current focus:** The owner tries the practice version of the club (`docs/areas/club.md`) and gets family feedback. Then build the live version.

## Done (recent sessions)
- Practice club built (DEC-015): the rules, all screens, animations, and fake members with a clock you control. Tested at phone size.
- Live at https://hobsonmovieclub.com: GitHub Pages publishes on every merge to `main` (DEC-003). Invite-only login, branded emails (Resend).
- New look (midnight blue and gold, F-2b) is live: curtain header, flat sections, ringless app icons (DEC-012). Invite/login emails restyled and pasted into Supabase.
- Movie card shows TMDB, IMDb and both Rotten Tomatoes scores (MDBList, DEC-013). Search puts well-known films first. Seerr "On our Plex?" check (DEC-011).
- Survey v2 and the owner-only admin page (results, Members & Plex, Plex activity, Notifications). Plex webhook and test push notifications work (DEC-006 to DEC-010).
- Sign-in bug fixed (2026-11-06): six invited people were stuck because their accounts were never confirmed (Supabase then says "Signups not allowed for this instance"). Confirmed by hand in the database.
- Privacy cleanup (2026-12-01): repo stays public. Old planning branch deleted; real names and Plex IDs swapped for made-up ones (#46). Older history still has two first names and a Plex ID (no emails, surnames or answers).
- Admin "Invite a member" box (Members & Plex tab) and `invite` function (DEC-014): sends the invite and confirms the account at once. Function deployed (v2), merged in #41.
- CI runs every project test, including the invite checks (#42).
- GIF search through KLIPY on `feat/club-app` (DEC-016), key in, no content filter. Half-star ratings in practice.
- Seerr requesting is live (DEC-011): admin-only "Request it on Seerr" on the lab page, tried for real 2026-12-02 and it worked (#47). One-pager redone as a picture-first timeline (no questions).

## In progress
- Branch `feat/club-app` (draft PR, not merged, nothing published).
- Not tried: practice notifications on a device, real posters when signed in, a real phone. The live server side doesn't exist yet.
- The admin invite box has still not been tried against the real Supabase.

## Next steps
1. I write the live storage design for the owner to approve, then the database tables (remote migration, needs OK) and the `club` function with an hourly timer. On pick it requests the movie through `_shared/seerr.ts` automatically; the owner only hears if it fails or isn't on Plex after 3 hours.
2. Owner: try one real invite; decide whether to publish practice for phone testing.
3. Owner: request KLIPY production access before launch (test key allows 100 searches an hour).
4. Later: real movie list (TMDB + MDBList), members re-pick their top 3, uploads from the phone (or drop that button).

## Open questions for the user
- Should Family Favorites skip the 70% score floor? (They don't now, so some favorites may never be offered.)

## Deferred housekeeping
- Don't send invites from the Supabase dashboard (they leave accounts unconfirmed); use the admin box.
- Money/entry fee, highlight reel, Razzie night and year-end awards: later ideas.
- Owner's Chrome is the supported browser; Brave on Android needs push enabled in its settings, iPhone needs Add to Home Screen.

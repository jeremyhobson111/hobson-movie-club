# Current state
**Last updated:** 2026-12-06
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
- Finished-watching prompt, badges, taste twins, poster wall, Wrapped specials, profile pictures (DEC-020, DEC-021).
- Admin People tab (DEC-019): Seerr Plex suggestions, Link to… on activity, admin in the club look.
- Launch rules (DEC-022): Sunday-night picking, watch-at-home age rule, survey favorites matched at start, club is the home page. Server and movie job updated 2026-12-06.
- Live club back end is online (DEC-017): tables, 5-minute timer and `club` function, checked live 2026-12-03. Not started yet.
- Seerr requesting is live (DEC-011): admin-only "Request it on Seerr" on the lab page, tried for real 2026-12-02 and it worked (#47). One-pager redone as a picture-first timeline (no questions).

## In progress
- Club work published (#45): practice at `club.html` (admin-only off the home network), admin page Club tab. The live club isn't started.
- Not tried: real push on a phone, starting the real club, the admin invite box against the real Supabase.

## Next steps
1. Owner presses Start on the Club tab (planned 2026-12-06). Then check the first picker was notified. The movie list (2,332) is re-checking release dates, 35 an hour, for about 3 days.
2. Owner: start the club from the admin page's Club tab once the list is ready, then make the live club the home page (needs OK).
3. Owner: check the admin People tab suggests the right Plex accounts (first real Seerr list, DEC-019); try one real invite; request KLIPY production access before launch.
4. Later: members re-pick their top 3; optional tidy-up of the `pg_net` linter warning.

## Open questions for the user
- Should Family Favorites skip the 70% score floor? (They don't now, so some favorites may never be offered.)

## Deferred housekeeping
- Don't send invites from the Supabase dashboard (they leave accounts unconfirmed); use the admin box.
- Money/entry fee, highlight reel, Razzie night and year-end awards: later ideas.
- Owner's Chrome is the supported browser; Brave on Android needs push enabled in its settings, iPhone needs Add to Home Screen.

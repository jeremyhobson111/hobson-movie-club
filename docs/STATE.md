# Current state
**Last updated:** 2026-12-07
**Current focus:** The real club is running (started 2026-12-06, 16 members, first week opens Mon 2026-12-07). Watch the first week and fix what the family finds.

## Done (recent sessions)
- 2026-12-08: This Week reminds anyone with under 3 favorites. Unmatched survey favorites matched by hand in the live club (owner approved). Seven members now have 3.
- 2026-12-07: Admin hub inside the club (`js/club/ui/admin.js`, tools shared with admin.html via `js/admin-views.js`). Not yet tried against real data. Old admin page kept for now.
- 2026-12-07: wide-screen layout for computers (900px and up, end of `css/club.css`).
- 2026-12-07: 16 badges (Century club has bronze, silver, gold, diamond), medal look and unlock pop-up; tear-off raffle card and new Golden Ticket.
- 2026-12-07: badges that needn't wait now count right away (`club` v10, see HANDOFF for the new way to deploy it). Open Plex reaches the movie from the owner's Android phone; iPhone still to be tried.
- 2026-12-07: fixed two crashes from the Open Plex change (home screen; About this movie once the trailer loaded). `tests/club-screens.test.mjs` draws screens and checks imports. Added a type-the-code tip on sign-in.
- Club shelf installed on Unraid by the owner; the picked movie shows in its own Plex library.
- "Open Plex" tries the phone app first, then the web (2026-12-07, `js/club/plex-link.js`). App opens on Android; Movie link published 2026-12-07 (`seerr` function v7). Seerr sends `mediaUrl`, not `plexUrl`; the app route is `plex://libraries/<server>/movie/<name>/<number>`. iPhone untested.
- Tutorial live (2026-12-07, #66, DEC-024): `tutorial.html` with step-by-step pictures and a 7-minute narrated video, opened from the top of the club's Help screen. Pictures from practice mode only.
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
- Live club back end is online (DEC-017): tables, 5-minute timer and `club` function. **Started 2026-12-06** from the admin Club tab: 16 members, names from the survey, 4 people with all 3 favorites matched, 3 with none.
- Search finds any movie (#61, #62): when the club list has under 5 matches the `club` function asks TMDB and saves real matches, and re-looks-up listed movies still missing release dates. `club` function v7. Cast and trailers are back in the real club (#63).
- Seerr requesting is live (DEC-011): admin-only "Request it on Seerr" on the lab page, tried for real 2026-12-02 and it worked (#47). One-pager redone as a picture-first timeline (no questions).

## In progress
- Club shelf (DEC-025): running; confirm the owner set the 15-minute User Scripts schedule.
- Everything else is merged and deployed (`club` v7, `club-films` v3).
- Not tried: real push on a phone, the admin invite box against the real Supabase.
- The tutorial video can be remade with `scripts/tutorial/` (see its README) when screens change.

## Next steps
1. Watch week 1: first picker's turn, auto-pick Tue 8pm, ratings, Sunday 9pm scores.
2. Favorites: on the Club tab press "Match favorites from the survey" to see unmatched titles; members can also add theirs on Profile (search now finds any movie).
3. The movie list is re-checking release dates, 35 an hour, until about 2026-12-09. Until then only older films are offered, plus anyone searched for.
4. Owner: try one real invite; check the admin People tab suggests the right Plex accounts (DEC-019); KLIPY production access (requested).
5. Later: members re-pick their top 3; optional tidy-up of the `pg_net` linter warning; the `.stuff` commit in an old branch's history (needs a force-push to erase, owner's call).

## Open questions for the user
- Should Family Favorites skip the 70% score floor? (They don't now, so some favorites may never be offered.)

## Deferred housekeeping
- Don't send invites from the Supabase dashboard (they leave accounts unconfirmed); use the admin box.
- Money/entry fee, highlight reel, Razzie night and year-end awards: later ideas.
- Owner's Chrome is the supported browser; Brave on Android needs push enabled in its settings, iPhone needs Add to Home Screen.

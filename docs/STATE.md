# Current state
**Last updated:** 2026-12-29
**Current focus:** The real club is running (started 2026-12-06, 16 members). Fix what the family finds, and small design improvements.

## Done (2026-12-07 and 08, all published)
- "Now showing" is a cinema ticket (design C); This Week and movie pages use the cinema banner (design A), with in-site trailers (DEC-027). Not yet tried on a real phone. Picker screen (design B) built 2026-12-08.
- Release 0.1.0 cut 2026-12-08.
- Fixed the Trailer button on This Week and a stray "null" under movies. Tutorial video and page remade (new music, under 25 MB, DEC-028).
- From the site walk: whole story on movie pages, two Admin wordings, raters listed first, late-review nudge, "Picked by you" alert (club v12), reel centered on screen.
- IMDb links (2026-12-15): logo button on movie pages and the picker; actor tiles open their IMDb page (`tmdb` v13 sends actor ids).
- Health check 2026-12-29: jobs, notifications and Plex requests healthy. Fixed "The club is busy" when several people tap at once (club v13).
- This Week keeps everything about this week's movie together, with "Last week" below it (2026-12-28).
- A spinning film reel replaced the "Loading…" text (`spinner()` in `js/dom.js`, `img/reel.svg`).
- Open Plex opens the movie in the phone app (works on Android and iPhone), from the owner's library (`js/club/plex-link.js`; see docs/areas/plex.md).
- Club shelf: a script on the owner's Unraid server puts picked movies in their own Plex library (DEC-025). Owner confirmed 2026-12-28 that the 15-minute schedule and the Seerr setting work.
- 16 badges with medals and an unlock pop-up; instant where possible. Tear-off raffle card; new Golden Ticket.
- Wide-screen layout (900px and up). Admin hub inside the club. Reminder for anyone with under 3 favorites.
- Unmatched survey favorites matched by hand in the live club (owner approved).
- Fixed two crashes the first Open Plex change caused; `tests/club-screens.test.mjs` now draws screens and checks imports.
- Earlier work: see CHANGELOG.md and docs/DECISIONS.md.

## In progress
- Nothing half-done. `main` is published. `club` function v13, `tmdb` v13, `seerr` v7, `club-picks` v1, `club-films` v3.
- Updating the `club` function: see docs/HANDOFF.md (DEC-026).

## Not yet tried
- Inviting, linking Plex and sending a test notification from the new Admin screens (they load real data).
- Raffle-winner animation and the pick screen with the new Golden Ticket; pick screen on a wide window.

## Next steps
1. Keep an eye on the weekly cycle; the first two full weeks (scores, votes, reveals, phone notifications) worked.
2. Decide whether to retire the old admin page (`admin.html`) after the new screens are proven.
3. Later: optional `pg_net` linter tidy-up; the `.stuff` commit in an old branch's history (force-push, owner's call).

## Open questions for the user
- Should Family Favorites skip the 70% score floor? (They don't now, so some favorites may never be offered.)

## Deferred housekeeping
- Don't send invites from the Supabase dashboard (they leave accounts unconfirmed); use the Admin screen.
- Money/entry fee, highlight reel, Razzie night, year-end awards, skip a turn / remove a member: later ideas.
- Owner's Chrome is the supported browser; Brave on Android needs push enabled, iPhone needs Add to Home Screen.

# Area: club (weekly movies, voting, points, seasons)

**Status:** live since 2026-12-06 (DEC-017, DEC-022). Practice mode remains at `club.html?practice` (admin only off the home network).
Family one-pager (private until the owner shares it): https://claude.ai/artifact/3KpGfm2F3oxsHk7MVy7Sy8

## Try it
`python -m http.server 8000`, then open http://localhost:8000/club.html?practice (plain `club.html` is the real club). The purple bar opens the controls: skip ahead, switch people, Plex behaviour, jump to a turn or the raffle, Golden Ticket, start over. Local notifications: Profile > Notifications on this device (localhost or https only). Signing in at localhost:8000 first should add real posters, cast and trailers (not tried yet).

## Rules (the numbers are all in `js/club/settings.js`)
- Pick Monday 9am; the app picks Tuesday 8pm. Ratings lock and the score shows Sunday 9pm. Replies and reactions open then too, on the mystery reviews; the author's own replies show as "The reviewer". Voting runs to Friday 6pm, when names, votes and the winner are revealed, even if everyone voted early.
- Draw: 10 weighted categories as 5 A/B pairs, then 5 movies (saved, one swap), pick one. Chosen categories rest 4 rounds (for people, only the name rests). Score floor 70% critics or audience, except Critics vs Audience; this includes Family Favorite. No sequels except Family Favorite. No age limit. A movie never repeats.
- Ratings: ½ to 5 stars in half steps (tap the left side of a star, or tap your star again, for a half).
- Points: rate 1, closest guess 1 (ties share it; 3+ ratings), vote 1, win 3 (split between tied winners, rounded up: 2 each for two, 1 each for three or more; needs 2+ reviews with words or a GIF). On-time raters vote, never for themselves. Late ratings: no points, vote or raffle credit, and no effect on the score.
- Extras (DEC-020): finished-watching rating prompt from Plex; `stats.js` has Wrapped (only once a season or year is over, DEC-021), taste twins, badges; profile pictures in `club_avatars`; poster wall at `#/wall`.
- Season: one turn each, random order. Points are raffle tickets; rate 60% of the movies on time (8 of 13) to enter. Raffle winner: Golden Ticket (no expiry, no score floor, no repeats). Top points (ties share): crown. New members get the season's last turn.
- Plex: missing movies are requested and checked hourly. The admin is told after 3 hours (at once if the request fails), then daily, 9am to 9pm, until ratings close. An admin button marks a movie as there. Members get no message when it arrives (owner's choice, 2026-12-03).

## Files
- Rules (no browser or database code, so the server can reuse them): `js/club/` `settings`, `categories`, `draw`, `time`, `scoring`, `engine` (actions, schedule, notifications), `view` (the only thing screens see; it keeps secrets secret, even from the admin).
- GIF search: `gifs.js` (KLIPY, straight from the browser, DEC-016).
- Practice: `practice.js` (pretend members, clock, Plex, saved in the browser), `sample-films.js` (real titles, details from memory), `movie-info.js`.
- Screens: `club.html`, `css/club.css`, `js/club/app.js` (tabs and links such as `#/movie/<id>`), `js/club/ui/*`.
- Tests: `tests/club*.test.mjs`, including what each person must NOT be able to see.

## Conventions
- Screens only use `client.view()`, `client.act()` and `client.searchFilms()`. The live version swaps in a client with the same three.
- Points are always calculated from saved ratings and votes, never stored. Finished season winners are stored.
- Each round keeps the schedule it started with. New notification types go in `engine.js`; add them to `ESSENTIAL` if they must reach people who chose "important only".
- Large text, 46px+ tap targets, words with icons, reduced-motion support.
- This repo is public: no family names, survey answers or messages in code, docs, tests or commits.

## Since launch (2026-12-07/08)
- Badges are in `stats.js` (16; Century club steps bronze, silver, gold, diamond). They count as soon as certain, and none depend on the stars you give (owner's rule). The unlock pop-up remembers what each device has shown.
- Admin screens: `js/club/ui/admin.js`, sharing tools with `admin.html` through `js/admin-views.js`; styles are scoped under `.admin-page`.
- Wide screens: the media query at the end of `css/club.css`; `split()` in `parts.js` makes two columns that vanish on phones.
- Golden Ticket is `goldenTicket()` in `parts.js`; use it everywhere.

## Search finds any movie (2026-12-06)
The club's list is only TMDB's best-known movies, so a newer favorite can be missing. The server's `search` now asks TMDB when fewer than 5 listed movies match, fills in up to 3 real matches (details + MDBList scores, same as `club-films`) and saves them to the list. Needs the TMDB and MDBList secrets already set for `club-films`. Movies with no scores, shorts and TV movies are skipped; the age rule still applies.

## Deploying the `club` function
See docs/HANDOFF.md (DEC-026). Needed whenever `js/club/` rules or the function change, because the server computes the view.

Saving: everything is one record, so only one save can win at a time. A save that loses waits a short random moment and is redone on fresh data, up to `SAVE_TRIES` (12) times, in `change()` in `handler.ts`.

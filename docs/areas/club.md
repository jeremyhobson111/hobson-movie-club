# Area: club (weekly movies, voting, points, seasons)

**Status:** practice version built (DEC-015). Nothing is live: no server side, no real data, not published.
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

## To go live (each step needs the owner's OK)
1. Done 2026-12-03: `club.html` is published. Practice is admin-only off the home network; the admin page's Club tab links to it and starts the live club.
2. Database and a `club` function running these rules, with an hourly or more frequent timer; the browser only gets `viewFor`. Storage design: `docs/areas/club-storage.md` (waiting for the owner's OK). Real notifications reuse `send-push`.
3. Real movie list: `supabase/functions/club-films` (DEC-018), filled in hourly. Then tune "fame" and the category minimums.
4. Seerr: allow requests (changes DEC-011), and check what the API key may do.
5. GIFs: KLIPY search is built (DEC-016, `js/club/gifs.js`); paste the owner's key into `KLIPY_KEY`. "From my phone" uploads still need storage before going live (or drop the button).
6. Members re-choose their top 3 by search (survey answers are free text). Make the app the home page, keep the survey reachable, and add Messages to the admin page or link to the app's Admin screen.

## Search finds any movie (2026-12-06)
The club's list is only TMDB's best-known movies, so a newer favorite can be missing. The server's `search` now asks TMDB when fewer than 5 listed movies match, fills in up to 3 real matches (details + MDBList scores, same as `club-films`) and saves them to the list. Needs the TMDB and MDBList secrets already set for `club-films`. Movies with no scores, shorts and TV movies are skipped; the age rule still applies.

## Deploying the `club` function
Done through the Supabase connector (`deploy_edge_function`, `verify_jwt` off, entry `supabase/functions/club/index.ts`). It must be sent **every** file it imports, by repo-relative path (14 on 2026-12-06: `club/index.ts` and `handler.ts`, `club-films/film.ts`, `_shared/seerr.ts`, and `js/club/` favorites, draw, categories, time, settings, view, stats, scoring, engine, gifs). Afterwards, fetch it back (`get_edge_function`) and compare with the repo. There is no Supabase command-line tool on this computer; installing it and signing in once would make deploys much simpler (ask the owner).

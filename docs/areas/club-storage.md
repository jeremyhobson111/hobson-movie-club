# Club storage design (approved and live 2026-12-02, DEC-017)

How the live club keeps its data. Built: migration `20261202000000_club_storage.sql`, `supabase/functions/club/`, `js/club/live.js` (open `club.html?live`). One change from the proposal: the timer needs no password, because it can only make the club catch up to the real time.

## The idea in one line
The whole club (members, rounds, ratings, votes, inbox, seasons) is saved as **one record** in the database. A new Edge Function, `club`, is the only thing that reads or changes it. It runs the same rule files as practice mode (`js/club/`) and sends each person only their own view (`viewFor`).

## Why one record instead of many tables
- The rules already work on one `state` object, and practice mode has tested them that way. The server can run the same files unchanged, so there is no second copy of the rules to keep in sync, and rule changes stay easy (DEC-015).
- The club is small: about 15 people and 52 movies a year. A year of club data is a few hundred kilobytes, which is tiny for Postgres.
- Secrets stay secret simply: the browser can't read the table at all. Hidden ratings, anonymous reviews and the picker's draw only ever leave the server through `viewFor`.
- Trade-off: you can't browse ratings as neat rows in the Supabase table viewer. An admin "download a copy" button can cover that if it's ever wanted.

## Tables (all with row-level security on and no browser access)
| Table | What's in it |
|---|---|
| `club_state` | One row: the whole club as JSON, plus a version number that goes up on every save. |
| `club_history` | A copy of the previous state on every save, kept 60 days. It's an undo button if a bug or a mistake ever scrambles something. |
| `club_films` | The real movie list (TMDB id, title, year, genres, people, both Rotten Tomatoes scores, fame, tags). Refreshed by a scheduled job. Separate from the state because it's big and shared. |

Existing tables stay as they are: `members` (names and emails), `admins`, `push_subscriptions`, `notification_log`, the survey and Plex tables. In the club, a member's id is their login id, and admin comes from `admins`.

## The `club` function
- **Look** (any signed-in member): load the state, run the schedule if anything is due, return `viewFor(me)`.
- **Act** (any signed-in member): e.g. `rate`, `vote`, `pick`. Load the state, run the action as that person, and save it only if the version hasn't changed in between. If two people save at the same moment, the second one retries automatically, so nobody's rating is lost.
- **Search movies** for the Golden Ticket and favorites, from `club_films`.
- **Timer**: Supabase's built-in scheduler (`pg_cron`) calls the function every 5 minutes. The function runs whatever is due: opening the week, the Tuesday auto-pick, reminders, Sunday's score, Friday's reveal, and season end. It also checks Plex hourly. Events land within 5 minutes of their time.
- **Seerr**: when a movie is picked (by a person, the Tuesday auto-pick or a Golden Ticket), the function asks Seerr for it right away using `_shared/seerr.ts`. Then it checks hourly. The admin is told at once if the request fails, or if the movie isn't on Plex after 3 hours (then daily, 9am to 9pm, until ratings close). Otherwise nobody has to do anything.
- **Notifications**: new inbox items are also sent to phones with the existing push code (DEC-010), skipping people who turned that type off. The once-only rule in `notification_log` stops repeats if the timer runs twice.

## The movie list
- A scheduled job (weekly) builds `club_films` from TMDB (popular and well-reviewed movies, plus the Best Picture list kept by hand) and MDBList (Rotten Tomatoes scores). MDBList's free plan allows about 1,000 lookups a day, so the first fill takes a few days, and after that only new or stale movies are looked up.
- "Fame" comes from TMDB's vote count. The category minimums get tuned once the real list exists.

## Things that change in the app
- The screens swap the practice client for a live one with the same three calls, so the screens themselves don't change.
- "From my phone" GIF uploads are dropped in the live club: KLIPY search covers GIFs, and uploads would need file storage. (Practice can keep the button.)
- Members re-pick their top 3 favorites by search the first time they open the club (the survey answers are free text).

## Safety and privacy
- Only the `club` function, using the server-only key, can touch these tables. Browsers and the public key get nothing.
- Nothing from these tables is ever written into the repo, and tests only use made-up people.
- If the timer ever stops, the next time anyone opens the app it catches up on everything that was due, in order.

## Costs
All within the free plans: Supabase (a few thousand function calls a month, well under the limit), TMDB, MDBList's free tier and KLIPY. No new services.

## What needs the owner's OK, in order
1. This design.
2. The database migration (three tables and the timer).
3. Putting the `club` function online.
4. Making the live club the home page (the survey stays reachable).

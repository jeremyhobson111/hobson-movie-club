# Decision log
<!-- Append-only. Not auto-loaded. One entry per meaningful choice. -->

## DEC-001: Plain HTML/JS + Supabase + GitHub Pages
- **Date:** 2026-11-01
- **Status:** accepted
- **Context:** A small family-only movie club site. Needs saved data and per-person login, but nothing complex.
- **Decision:** Plain HTML/CSS/JS with no build step, Supabase for database and email login, GitHub Pages for hosting. Family-only, not for sale or handoff (handoff paperwork skipped). No payments.
- **Alternatives considered:** Vite + React (more structure, but adds a build step and dependencies); Netlify hosting (rejected: free credits matter and Pages is enough for static files).
- **Consequences:** No build tools to maintain. Everything runs in the browser, so security depends on Supabase row-level security, not hidden code. The Netlify rule file (80-deploy-netlify-supabase.md) and netlify.toml.example do not apply; they can be removed with approval. GitHub Pages has no deploy previews, so test locally.
## DEC-002: Remove Netlify files, add GitHub Pages deploy rule
- **Date:** 2026-11-01
- **Status:** accepted
- **Context:** DEC-001 chose GitHub Pages, so the Netlify rule file and config example were dead weight.
- **Decision:** Deleted `80-deploy-netlify-supabase.md` and `netlify.toml.example`; added a short `80-deploy-github-pages.md` (do not auto-publish on merge). Also removed the Netlify lines from `.claude/settings.json`.
- **Visibility:** GitHub Pages on the free plan needs a public repo, so the owner made this repo public on 2026-11-01. Nothing secret is stored in it (the Supabase anon key is public by design). Pages sites are public on the internet, so survey/review data stays in Supabase behind login.

## DEC-003: Publish to GitHub Pages on every merge to main
- **Date:** 2026-11-02
- **Status:** accepted
- **Context:** All work already goes through branches, PRs and a CI check. Pages is free and the site is family-only with no payments. A separate manual publish step added effort for little safety.
- **Decision:** `.github/workflows/pages.yml` deploys the repo to GitHub Pages on every push to `main`. This replaces the DEC-002 rule "do not auto-publish on merge", and the old rule that nothing is released until the owner asks (tags/releases are now optional milestone markers).
- **Alternatives considered:** Manual "Publish" button (workflow_dispatch): safer but extra clicks; separate publish branch: more moving parts.
- **Consequences:** A merge is live within a couple of minutes, so only ready work is merged and login/saving is tested locally first. No previews. Roll back with a revert PR. Also decided: the survey switched to the shorter v2 questions before the first publish.

## DEC-004: TMDB lookups go through a Supabase Edge Function
- **Date:** 2026-11-04
- **Status:** accepted. Deployed 2026-11-04 (function `tmdb`, version 1, verify_jwt on) with the owner's approval. Redeploy after any change to supabase/functions/tmdb/index.ts (ask first).
- **Context:** Movie search, posters and details come from TMDB. Its token must not be in browser code on a public site.
- **Decision:** One Edge Function, `supabase/functions/tmdb`, holds the token as the Supabase secret `TMDB_READ_TOKEN`. The browser calls it with the person's login token; it only serves signed-in users, only allows our site origins, and returns a trimmed result (search list, or one movie with cast, trailer, US streaming, rating). The site shows the TMDB attribution notice.
- **Alternatives considered:** Token in the browser (rejected: public); a separate server (rejected: a third service).
- **Consequences:** Needs a deploy of the function and the secret. Free tier limits apply. Non-commercial use only under TMDB terms (fine for a family club; revisit if it is ever sold). TMDB does not know about Plex, so "available on Plex" is a separate question.

## DEC-005: Daily keep-alive so Supabase does not pause
- **Date:** 2026-11-04
- **Status:** accepted (owner approved)
- **Context:** The Supabase free plan pauses a project after about a week with no activity. A biweekly club could go quiet that long.
- **Decision:** `.github/workflows/keep-supabase-awake.yml` runs daily and makes one REST request with the public key. A 401 "permission denied" from Postgres (or a 200) counts as healthy; anything else fails the job, so GitHub emails the owner. Chosen over relying on the future reminder job, since this is simple and checkable.
- **Alternatives considered:** Supabase Pro plan (paid, no pausing); a pg_cron job (unclear whether internal calls count as activity).
- **Consequences:** GitHub disables scheduled workflows after 60 days with no repo activity (it emails a warning first); any merge re-arms it. If the project is ever paused anyway, restore it from the Supabase dashboard.

## DEC-006: Admin access via an `admins` table
- **Date:** 2026-11-04
- **Status:** accepted. Migration applied 2026-11-04 with the owner's approval; the owner was added as the first admin. Checked in the database: an admin sees all survey rows, a regular member only their own, a stranger none.
- **Context:** The owner needs a page that is only theirs: survey results now, Plex account linking next.
- **Decision:** A table `admins (user_id)` lists admins. Row-level security lets a signed-in person see only their own row there (how the page asks "am I an admin?"), and an extra policy lets admins read all `survey_responses`. No API write access to `admins`: the owner adds themselves once in the Supabase SQL editor. The page `admin.html` only chooses what to show; the database enforces access.
- **Alternatives considered:** Hiding the page or checking an email in JavaScript (rejected: not real protection); a service-role Edge Function (more moving parts than a policy).
- **Consequences:** Admins can read, not edit, other people's answers. Plex linking will add more admin-only tables the same way.

## DEC-007: Members table and linked Plex accounts
- **Date:** 2026-11-04
- **Status:** accepted. Migration applied 2026-11-04 with the owner's approval. Checked in the database: a new login gets a member row (trigger); an admin sees everyone and can link and rename; a member sees only their own row and no Plex links and cannot change anything; a stranger sees nothing; the same member plus the same username twice is refused; the same username on two members is allowed.
- **Context:** Plex "finished watching" alerts need to know which club member a Plex username belongs to, including alternate accounts such as a spouse's. The website cannot read the login list.
- **Decision:** `members` (one row per login, filled by a trigger on `auth.users`, backfilled for existing people) and `plex_accounts` (many-to-many: a member can have several Plex usernames, and one shared username, e.g. a couple's account, can be linked to several members; once per member, case-insensitive). An alert for a shared account goes to every member linked to it. Admins manage both from the admin page. A member can read only their own `members` row; `plex_accounts` is admin-only for now.
- **Alternatives considered:** Putting a Plex username column on the survey row (rejected: only one account per person, and not every member answers the survey); linking by Plex numeric account id (kept for later; the username is what the owner can type today, and the webhook field to match will be confirmed when the webhook is built).
- **Consequences:** The `auth.users` trigger is the only place `members` rows are created. Deleting a login deletes the member and their links.

## DEC-008: Plex webhook receiver, linked by Plex name, ids confirmed later
- **Date:** 2026-11-04
- **Status:** accepted. Migration applied and `plex-webhook` deployed (verify_jwt off, version 1) on 2026-11-04 with the owner's approval. Checked: the deployed function refuses requests until the secret is set; admins read `plex_events`, members and strangers see none, and nobody can write it from the website. Still to do: owner sets `PLEX_WEBHOOK_SECRET` and adds the webhook in Plex, then a real event confirms the payload.
- **Context:** The owner has Plex Pass and wants a notification when a member finishes the week's movie on Plex. Some accounts are managed home users with a display name but no username, and couples can share one account. Plex's webhook `Account` has an `id` (the owner is always 1), a `title` and an avatar URL; webhooks fire for every user's plays and the receiver must filter (Plex support article).
- **Decision:** (1) Function `plex-webhook` (public, secret in the address, writes with the service role) logs movie `media.play` / `media.scrobble` events to `plex_events`; no notifications yet. (2) Members are linked to Plex accounts by **name** (`plex_accounts.plex_name`: a username, or a managed user's display name), case-insensitive; `plex_user_id` is stored for a later step. (3) The admin "Plex activity" tab shows recent events and which members each matches, so the owner can see exactly what Plex sends. (4) A full user list pulled from plex.tv with the owner's token (unofficial endpoints) is the next step, built only after real events show how its ids relate to the webhook's.
- **Alternatives considered:** Match by webhook id now (rejected: the owner is id 1 in the webhook but a large id on plex.tv, so ids from the two places probably differ); a "seen accounts" picker (owner declined).
- **Consequences:** Two accounts with the same display name could be confused; the activity tab makes that visible. Needs two secrets (`PLEX_WEBHOOK_SECRET`, later `PLEX_TOKEN`).

## DEC-009: Link Plex accounts by a typed-in Plex ID; no Plex token stored
- **Date:** 2026-11-04
- **Status:** accepted. Migration `20261104000400` applied 2026-11-04 with the owner's OK; checked in the database: same member + same id refused, id 0 and negative refused, the same id on two members allowed, name-only links still work.
- **Context:** Real Plex alerts showed `Account.id` is a large plex.tv-style number for both the owner and a managed user, not 1 as Plex's help page says, and `Account.title` is the display name. A user-list picker would need the owner's Plex token as a secret, which works like a password for the whole Plex account. The owner declined that risk and has another way to find Plex ids.
- **Decision:** No `PLEX_TOKEN`, no user-list picker. The owner types each member's Plex ID (and optionally a name and note) in the admin page. Alerts are matched by ID when the link has one, otherwise by name (case-insensitive). The activity tab shows each event's Plex ID so it can be copied. `plex_name` stays required (a blank name with an ID becomes "Plex ID <n>").
- **Alternatives considered:** plex.tv user-list picker (rejected: token risk); matching by name only (kept as fallback: names can repeat or change).
- **Consequences:** Members must be linked by hand, once. An account is the same account if the IDs match, or (when either has no ID) the names match. Supersedes the "user list" step in DEC-008.

## DEC-010: Push notifications via Web Push, the `web-push` library inside one Edge Function
- **Date:** 2026-11-04
- **Status:** accepted. Migration `20261104000500` applied and `send-push` deployed (verify_jwt on, `web-push@3.6.7`) on 2026-11-04 with the owner's approval. Checked in the database as admin, member, stranger and the service role: members see and manage only their own devices and cannot read the encryption keys (nor can admins), only the function's role writes the log, the once-only rule refuses a repeated reminder, anon has no access. Checked live: the function refuses no-login and the public key, and allows the site's origin.
- **Context:** Members should get reminders and prompts on their phones without email (owner's choice). The installed app (PWA) with Web Push does that, free, with no third service.
- **Decision:** Browser side: `manifest.webmanifest` + `sw.js` (no caching) + a "Turn on notifications" card. Server side: Edge Function `send-push` using the npm library `web-push@3.6.7` (new dependency, runs only on Supabase, owner approved) with VAPID keys kept as Supabase secrets. Devices live in `push_subscriptions` (column-level grants keep the encryption keys out of the browser); sends are recorded in `notification_log`, whose unique (member, kind, dedupe key) rule will make automatic reminders once-only. For now only admins can send, and every message is prefixed "Test:". Chrome is the supported browser (Brave on Android blocks push by default; iPhone needs Add to Home Screen).
- **Alternatives considered:** Writing Web Push encryption ourselves (rejected: easy to get subtly wrong); email (rejected by the owner); a hosted push service (a third service).
- **Consequences:** The key pair must never change. Dead devices are removed when the push service reports them gone. The timer-driven reminders (pg_cron) and event-driven sends come later and reuse this sending code.

## DEC-011: Seerr status check through one read-only Edge Function
- **Date:** 2026-11-04
- **Status:** accepted for the read-only check. Function `seerr` is written and tested locally; not deployed and secrets not set yet.
- **Context:** When a movie is picked, the club needs to know if it is already on Plex. The owner's Seerr is reachable from the internet and knows what is on Plex and what has been requested.
- **Decision:** New Edge Function `seerr` (verify_jwt on, signed-in members only) calls `GET /api/v1/movie/<tmdb id>` on the owner's Seerr and returns only `{ status, plexUrl }`. `SEERR_URL` and `SEERR_API_KEY` are Supabase secrets, never in the browser. It never requests anything. The movie card on the lab page shows the result.
- **Alternatives considered:** Calling Seerr from the browser (rejected: would expose the API key); asking TMDB (it does not know about Plex).
- **Consequences:** If the owner's server is off, the card says it couldn't check, and nothing else breaks. Requesting a movie (owner only) is a later, separate step.
- **Update 2026-12-01 (requesting):** The function also takes `POST { id }` from admins only (checked against the `admins` table as the caller). It asks Seerr for the regular (not 4K) copy, unless the movie is already on Plex, downloading or requested. Requests made with the API key count as the Seerr admin's, so Seerr approves them and the default Radarr starts at once. The Seerr code lives in `supabase/functions/_shared/seerr.ts` so the club's server code can reuse it for automatic requests. The lab movie card has an admin-only "Request it on Seerr" button. Deployed 2026-12-01 (version 3) with the owner's OK; the owner tried a real request from the lab page on 2026-12-02 and it worked.

## DEC-012: Site look is "midnight blue and gold" (design F-2b)
- **Date:** 2026-11-05
- **Status:** accepted
- **Context:** The owner compared eight looks (and colour variants) as mockups and chose F-2b: the velvet-curtain layout in midnight blue with gold trim.
- **Decision:** Colours live as variables at the top of `css/style.css`. Full-width striped curtain header with a round logo (`img/logo-round.png`, gold outline drawn in CSS), flat sections with thin lines instead of boxed cards, serif text, gold buttons/checkboxes, centred movie page. App icons and favicon are the logo art without the gold ring, filling the square so phones can crop them. Invite/sign-in email files restyled to match.
- **Alternatives considered:** Keeping the boxed-card look with new colours (rejected by the owner).
- **Consequences:** The wide `banner.jpg` is no longer used on the site (emails no longer use it either). Email changes only take effect when pasted into Supabase.

## DEC-013: IMDb and Rotten Tomatoes scores through MDBList (one read-only Edge Function)
- **Date:** 2026-11-05
- **Status:** accepted; function deployed 2026-11-05 and tried against real MDBList (it worked for a different movie; Parasite has no audience score in MDBList).
- **Context:** The owner wants IMDb, Rotten Tomatoes critic and Rotten Tomatoes audience scores on the movie card. TMDB has none of them. OMDb has IMDb and the critic score but no sign of the audience score.
- **Decision:** New Edge Function `ratings` (verify_jwt on, signed-in members only) calls MDBList by TMDB id and returns `{ imdb, rtCritic, rtAudience, sources }`. `MDBLIST_API_KEY` is a Supabase secret. The free plan allows about 1,000 lookups a day, so browsers may cache a result for a day.
- **Alternatives considered:** OMDb (no audience score found); scraping Rotten Tomatoes (rejected: against their terms, fragile).
- **Consequences:** A fourth outside service. If MDBList is down or over its limit, the card just says it couldn't get the scores. The exact field names (`imdb`, `tomatoes`, `tomatoesaudience`) come from MDBList docs found secondhand; `sources` in the response shows the real names if any are wrong.

## DEC-014: Admin invites create an already-confirmed account (Edge Function `invite`)
- **Date:** 2026-11-06
- **Status:** accepted. Function `invite` deployed (v2) and the admin box merged in #41. Not yet tried against the real Supabase from the admin page (only tested with a fake one); the owner is to try one invite to an address they control.
- **Context:** Six of fourteen invited people could not sign in. A dashboard invite leaves the account unconfirmed until the emailed link is clicked, and Supabase refuses the normal sign-in email for an unconfirmed account while public sign-ups are off ("Signups not allowed for this instance"). Links expire or get used up by mail apps. The six were fixed by hand in the database (2026-11-06).
- **Decision:** New Edge Function `invite` (verify_jwt on, admins only, checked as the caller). It sends the invite email, then marks the account confirmed with the service key (built-in secret, no new secrets). The admin page's Members & Plex tab has an "Invite a member" box. The invite email also says to just sign in at the site.
- **Alternatives considered:** Keep dashboard invites and confirm by hand (rejected: easy to forget, needs the database); turn on public sign-ups (rejected: breaks invite-only).
- **Consequences:** Anyone invited this way can sign in immediately. Invites sent from the Supabase dashboard still have the old problem, so use the admin box instead. Re-inviting an existing address returns "already a member".

## DEC-015: Club rules as shared plain code, with a browser-only practice mode first
- **Date:** 2026-12-01
- **Status:** accepted for practice mode (the owner asked for a test version with fake data before going live). How the live club stores its data is NOT decided.
- **Context:** The rules (draw, voting, points, raffle) may change after family feedback, even once the club is running. The owner wants to test every feature first. Ratings, review authors and the draw must stay secret, so the live rules can't run in each member's browser.
- **Decision:** The rules are plain JavaScript in `js/club/` with no browser or database code. Practice mode runs them in the browser with made-up people, a clock the owner controls and a pretend Plex. The live club will run the same files on the server and send each person only their own view. Rule values are in `settings.js`. Voting always runs until Friday 6pm (replaces the earlier idea of revealing once everyone has voted).
- **Alternatives considered:** A second Supabase project for testing (more setup, and it would be needed before any screen could be tried); writing the rules in SQL (harder to change and test).
- **Consequences:** No new dependency or cost. Practice doesn't test sign-in, saving to the database, real push messages or Seerr, so each needs its own test before launch.

## DEC-016: GIF search through KLIPY, called straight from the browser
- **Date:** 2026-12-01
- **Status:** accepted; built and tested with fake results. Waiting for the owner's KLIPY key (`KLIPY_KEY` in `js/club/gifs.js`). Until then the picker shows the practice stand-ins.
- **Context:** Phone GIF keyboards didn't work in the review box, and the four built-in GIFs are too few. Tenor's API is closing; GIPHY's production access is paid and negotiated. KLIPY offers a test key (100 searches an hour) and a production key with no limit on request through its Partner Panel; no price is published.
- **Decision:** The review screen gets a "Find a GIF" panel (trending first, then search) using KLIPY's search API with `content_filter=medium`. KLIPY's rules require the requests to come from the member's browser, not our server, so the key is in the site code, like the Supabase publishable key. We save only KLIPY's picture link, never a copy. The rules engine refuses GIF links from anywhere else. The box says "Search KLIPY" (required) and "Powered by KLIPY". KLIPY gets a random id per device, not the member's account id. Ads are off (a Partner Panel setting).
- **Alternatives considered:** GIPHY (paid production access); a server-side proxy (against KLIPY's rules); uploads only (needs storage, and phones don't paste GIFs reliably).
- **Consequences:** A fifth outside service. Anyone can copy the key from the public site, which only lets them run GIF searches under our name; the Partner Panel can replace it. If KLIPY ever disappears, old reviews' GIFs stop showing (the words stay).

## DEC-017: The live club is one saved record, run by a `club` Edge Function
- **Date:** 2026-12-02
- **Status:** accepted (owner approved the design in `docs/areas/club-storage.md`). Built and tested with a pretend database (`tests/club-server.check.mjs`, in CI). With the owner's OK on 2026-12-02: migration `20261202000000_club_storage` applied and `club` deployed (version 1, verify_jwt off). Checked live: the timer ran at 05:50 UTC and the server answered OK, logins are required for everything else, and the browser key is refused on all three tables. The club hasn't been started (needs the movie list). 2026-12-03: version 2 adds an admin `status` call for the admin page's new Club tab (start the club, add members, movie list progress, practice link). `club.html` is now published; practice stays admin-only off the home network. Leftover linter warning: `pg_net` sits in the `public` schema; moving it means dropping and re-adding the extension, not done.
- **Context:** The rules already run on one `state` object in practice mode (DEC-015), and the club is small (about 15 people, 52 movies a year).
- **Decision:** Tables `club_state` (one JSON row with a version number), `club_history` (previous state on every save, 60 days) and `club_films` (the movie list), all with row-level security on and no browser access. Edge Function `club` (verify_jwt off; it checks logins itself through Supabase Auth) runs the same `js/club/` files: view, act, search, admin setup and add-member. A save only succeeds if nobody else saved in between, otherwise it retries. A `pg_cron` job calls it every 5 minutes to run whatever is due. On a pick it asks Seerr at once (`_shared/seerr.ts`) and rechecks hourly. New notifications are pushed with the existing VAPID keys, made once-only by `notification_log`. The page `club.html?live` uses it; plain `club.html` stays practice until launch. "From my phone" GIF uploads are practice-only.
- **Alternatives considered:** One table per thing (ratings, votes, rounds), which means rewriting the rules for the database and keeping two copies in sync; a timer password (not needed: the timer call can only catch the club up to the real time).
- **Consequences:** No neat rows in the table viewer. The timer also keeps the free project awake. The movie list job (filling `club_films`) is still to build; the club can't start until it has at least 50 movies.

## DEC-018: The club's movie list comes from TMDB, MDBList and Wikidata, filled in hourly
- **Date:** 2026-12-03
- **Status:** accepted (the owner asked for the movie list job). Built and tested with pretend services (`tests/club-films.check.mjs`, in CI). With the owner's OK on 2026-12-03: migration `20261203000000_club_films_job` applied and `club-films` deployed (version 1, verify_jwt off). First real run added 35 movies in 19 seconds with correct genres, tags and scores; about 2,270 candidates, so the list is full in about 3 days.
- **Context:** The live club needs a real movie list with the facts the categories use (genres, people, decade, scores, fame, Best Picture, true story, book, series). Practice used about 160 movies written from memory.
- **Decision:** Edge Function `club-films` (verify_jwt off, refuses to run twice within 40 minutes). Candidates, in order: TMDB's 1,500 most-rated movies scoring 6.0+ (best known first), 400 English-language hidden gems (250 to 2,000 votes, 7.2+), and every Best Picture nominee from Wikidata's free public query service (no account; it links nominees to TMDB ids). Each run fills in up to 35 missing movies from TMDB details (genres, cast, director, keywords, collection, US rating) and MDBList (Rotten Tomatoes critic and audience, IMDb as the stand-in audience score). Fame comes from TMDB vote counts (under 2,000 = hidden gem, 8,000+ = everybody knows it). Movies turned down (TV movies, shorts, no scores) go in `club_films_skipped`. Everything is refreshed after 90 days. A `pg_cron` job runs it hourly at :17.
- **Alternatives considered:** A hand-kept Best Picture list (error-prone); a bigger batch (would use up MDBList's free 1,000 a day and break the movie card scores); a queue table of candidates (more parts; re-listing about 100 TMDB pages an hour is free).
- **Consequences:** About 2,000 movies, filled in over 2 to 3 days. Wikidata is a new outside source but needs no key or account; if it's down, a run just skips the Best Picture marks. Keyword-based tags (true story, book, sports, musical) depend on TMDB's community keywords, so a few movies will be missing a tag.

## DEC-019: One People tab; Plex accounts suggested from Seerr
- **Date:** 2026-12-03
- **Status:** accepted (owner chose options 1, 2, 4 and 5). Built and tested with sample data; `seerr` deployed 2026-12-03 with the owner's OK. The Seerr user list has not been tried against the real server yet.
- **Context:** Plex IDs were typed in by hand, and member facts were spread across the admin page.
- **Decision:** The admin page's "Members & Plex" tab becomes **People**: one card per person (name, email, Plex accounts and who shares them, in the club, notifications, survey), invite at the top, manual linking tucked away. `seerr` gains an admin-only `GET ?users=1` returning only Plex id, name and email of Seerr's Plex users (never cached); the page suggests a link when the emails match. Unlinked rows on Plex activity get "Link to…". The admin page uses the club app's styles. Adding someone to the running club moved from the Club tab to People.
- **Alternatives considered:** A Plex token in our secrets (declined before, DEC-009); "Sign in with Plex" for every member (more work for the family; kept for later).
- **Consequences:** Matching only works when someone's Plex email is the one they were invited with; the rest are listed or linked from activity. Managed Plex users aren't in Seerr, so they're linked from activity or by hand.
- **Update 2026-12-03:** each person's card has an "Add a Plex account" list (Seerr's users plus accounts seen watching), so typing IDs is rarely needed. Partners sharing an account pick the same one; no separate pairing record.

**DEC-018 update, 2026-12-03:** added a documentary candidate list (English, 100+ TMDB votes, 7.0+, up to 100), listed first, because the other two lists would find almost none. `club-films` version 2 deployed 2026-12-03 with the owner's OK; documentaries not yet seen arriving.

**DEC-015 update, 2026-12-03:** tied favorite reviews split the 3 win points, rounded up (2 each for two, 1 each for three or more). Members are no longer messaged when a movie arrives on Plex.

## DEC-020: Finished-watching prompt, season recap, taste twins, badges, year awards and poster wall
- **Date:** 2026-12-03
- **Status:** accepted (owner's picks from the ideas list; the prompt was part of the original plan). Live in practice; the real club server and migration `20261203000200_club_reads_plex_accounts` need the owner's OK.
- **Decision:** The `club` function's 5-minute check reads Plex "finished" events for the movie being watched, matches them to linked accounts, and asks that member once to rate it (only before the score is out, only if unrated). The fun numbers are pure code in `js/club/stats.js`, built only from public information (revealed weeks, or published scores). Awards are per calendar year, computed (no voting), "so far" until the year ends.
- **Consequences:** The prompt arrives within about 5 minutes of Plex marking a movie finished (about 90% watched), and only for people with a linked account.

## DEC-021: "Wrapped" specials and optional profile pictures
- **Date:** 2026-12-03
- **Status:** accepted (owner's request, replaces DEC-020's running year awards and season-page recap). Migrations `20261203000200` and `20261203000300` applied and `club` redeployed with the owner's OK.
- **Decision:** Season and year highlights appear only once over (season: after its raffle; year: after it ends and its last week is revealed), as a tap-through "Wrapped" with a two-week banner on This Week and a replay list on Standings. Profile pictures are optional: the browser shrinks them to a 192px JPEG, stored in `club_avatars` (RLS on, no browser access, not inside the club record) and sent only to club members by the `club` function.
- **Alternatives considered:** Supabase Storage (a public bucket would let anyone with the link see family photos; a private one needs signed links, more moving parts); keeping pictures in the club record (would bloat every view and the history).

## DEC-022: Launch rules: Sunday-night picking, watch-at-home age rule, favorites from the survey, club as the home page
- **Date:** 2026-12-06
- **Status:** accepted (owner's decisions). Site side published 2026-12-06 (#59). With the owner's OK the same day: migration `20261206000100_club_reads_survey` applied, `club` deployed (v5) and `club-films` (v3). Movies saved before dates were kept are re-fetched at 35 an hour.
- **Decision:** (1) The next picker's turn opens Sunday 9pm, the moment the current movie's ratings lock, so people can pick early; the auto-pick stays Tuesday 8pm. (2) No oldest limit. A movie must have been out 90 days (`draw.minAgeDays`) and, if under 18 months old, have a digital or disc release that has happened (`released` and `home` dates from TMDB, kept by `club-films`; rows saved before that are re-fetched over a few days and, until then, only last year and earlier is offered). The Golden Ticket obeys it too. (3) A year's Wrapped needs 20 movies in that year (`wrappedMinMovies`), so 2026 gets none. (4) The favorites people typed in the survey (question 3) are matched to the list by title when the club starts, and on request from the Club tab; the server may read `survey_responses` (read only) and only admins see titles it couldn't match. (5) `index.html` sends signed-in members straight to `club.html`; the survey is at `index.html?survey`. A club started after Tuesday 9am opens next Monday's round. The pick order is shuffled every season (nobody picks twice in a row across seasons).

## DEC-023: Search adds unlisted movies from TMDB
- **Date:** 2026-12-06
- **Status:** accepted (owner asked to widen the search). `club` deployed (v7), #61 and #62.
- **Decision:** When a search finds fewer than 5 listed movies, the `club` function asks TMDB, fills in up to 3 matches (best known first) with scores, the same way `club-films` does, and saves them to `club_films`. Listed movies still missing release dates are re-looked-up the same way. The score and watch-at-home rules still apply.
- **Alternatives considered:** adding single titles by hand (hits the same wall each time); lowering the hourly job's rating-count bar (a much bigger list and more MDBList lookups).
- **Consequences:** The list grows with whatever people search for, and those movies can come up in draws. Each new movie uses one MDBList lookup.

## DEC-024: Tutorial page and video
- **Date:** 2026-12-07
- **Status:** accepted; the owner approved the video and it was published 2026-12-07 (#66).
- **Decision:** A static `tutorial.html` (linked from the top of the club's Help screen) explains the club step by step with phone screenshots, and plays a tall (9:16) narrated video. All pictures come from practice mode (made-up members), and the "add to home screen" and notification-permission screens are drawings, because those belong to the phone, not the site. The video and pictures live in `img/tutorial/` (published with the site; the video is about 20-30 MB). Narration: Microsoft's free neural voice ("Ava", via edge-tts). Music: "Carefree" by Kevin MacLeod, CC BY 4.0, credited on the page and at the end of the video.
- **Alternatives considered:** YouTube (unlisted) hosting (smaller repo, but an outside player and account); a wide 16:9 video (better on a TV, smaller on a phone held upright).
- **Consequences:** When screens change a lot, the pictures and video go stale. The recording tools live in `scripts/tutorial/` (owner's OK, 2026-12-07) with their own dev-only dependencies: `playwright-core` (npm, drives Chrome) and `edge-tts`, `numpy`, `pillow` (Python). None of them ship with the site. How to remake the video: `scripts/tutorial/README.md`.

## DEC-025: Club shelf is filled by a script on the Plex server
- **Date:** 2026-12-07
- **Status:** accepted (owner's request); function deployed and server script installed 2026-12-07.
- **Context:** The owner wants picked movies, with subtitles, in their own Plex library, kept for good. Server is Unraid; Radarr manages every movie.
- **Decision:** A bash script on the server pulls the picked movies from a new read-only function `club-picks` (own secret key), finds files through Radarr and hardlinks them into the club folder every 15 minutes.
- **Alternatives considered:** A Plex collection (rejected: harder to find on a TV); the club pushing to the server (rejected: needs a new way in from the internet); Radarr/Plex keys in Supabase (not needed).
- **Consequences:** One more function and one script to install. Server keys stay on the server. Setup in `docs/areas/club-shelf.md`.

## DEC-026: The club server is deployed by importing a pinned commit
- **Date:** 2026-12-07
- **Status:** accepted; in use (`club` v10, v11, v12).
- **Context:** The function imports many files, and sending them through the Supabase connector meant retyping about 90 KB, where one slip could break the live club. There is no Supabase command-line tool on the owner's computer.
- **Decision:** Deploy a one-line `index.ts` that imports the function from raw.githubusercontent.com at an exact commit on `main`. The code is bundled at deploy time.
- **Alternatives considered:** Retyping every file (error-prone); installing the Supabase CLI (a new tool and a sign-in; still an option).
- **Consequences:** Deploys need the repo to stay public. The steps are in `docs/HANDOFF.md`.

## DEC-027: Trailers play inside the site
- **Date:** 2026-12-08
- **Status:** accepted.
- **Context:** The owner wants people to stay in the club site, not be sent to YouTube, when watching a trailer.
- **Decision:** Embed YouTube's privacy-enhanced player (youtube-nocookie.com), loaded only when someone taps Trailer. The screen doesn't redraw in the background while a trailer plays. Rating letters are images cut from the rating lettering and used as stencils (`img/rating/`).
- **Alternatives considered:** Linking out to YouTube (what we had); autoplaying after the ticket prints (phones often block sound, and it would be loud).
- **Consequences:** YouTube is contacted only after a tap. The rating images are public with the repo.

## DEC-028: New tutorial music, video under 25 MB (2026-12-08)
- **Decision:** Replaces the music named in DEC-024 with "Backbay Lounge" by Kevin MacLeod (CC BY 4.0, credited the same way). The video is encoded at 720x1280 and kept under 25 MB.
- **Why:** The owner found the old track overused, and Messenger only takes files up to 25 MB.

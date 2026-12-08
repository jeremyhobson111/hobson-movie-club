# Changelog

All notable changes. Format based on Keep a Changelog; versions follow semver.

## [Unreleased]
- This Week reminds anyone with fewer than 3 favorite movies to add them.
- The club's Admin screen has everything from the old admin page, behind tiles, with a "Needs you" box.
- A proper wide-screen layout on computers: tabs across the top and side-by-side columns. Phones are unchanged.
- Eight new badges, a medal look, and a "Badge unlocked" celebration.
- Raffle progress is a tear-off card, and the Golden Ticket has a new look.
- Badges that don't depend on the week's result (first rating, streaks, early bird, chatterbox) appear right away.
- "Open Plex" opens the movie in your own library in the phone app.
- Sign-in screen: home screen app users are told to type the code instead of tapping the link.
- Fixed: "About this movie" stopped working once the trailer had loaded.
- Fixed: the home screen crashed once the week's movie was on Plex.
- Club shelf (not installed yet): a server script puts picked movies and subtitles in their own Plex library (DEC-025).
- "Open Plex" now tries the Plex app on Android, iPhone and iPad (falling back to the web) and aims straight at that week's movie.
- New tutorial page (`tutorial.html`) with step-by-step pictures and a narrated video, opened from the top of the club's Help screen (DEC-024).
- Practice version of the weekly club (`club.html`, not published): A/B picking, ratings, mystery-review voting, points, raffle, stats, standings, profile, help and messages.
- Survey page: invite-only email login (link or 6-digit code) and the 19-question family survey, saved per person.
- Site restyled to a navy and gold theme inspired by spotle.movie.
- Site renamed to Hobson Movie Club.
- New logo banner in the header, favicon and app icons; header font no longer relies on fonts missing from phones.
- Branded login and invite email templates saved in supabase/email-templates/.
- Fixed survey question titles sitting half outside their cards.
- Survey question 7: removed the "Couldn't easily find or watch it" option.
- Login page no longer says the code is 6 digits (Supabase sends 8).
- Fixed a white strip at the bottom on phones while the address bar hides/shows (background is now a fixed layer sized to the tallest screen).
- Lab test page (lab.html): TMDB movie search, movie card and a review section (reviews saved in the browser only). TMDB lookup function written (not deployed yet).
- Lab page: removed a stray "null" shown above the search box.
- Favicon is now a true circle with a transparent outside; app icons are the circle centered on a dark square.
- Daily keep-alive job so the Supabase free plan does not pause the project.
- Admin page (admin.html, owner only): survey results by question and by person. Needs the admin database change applied (DEC-006).
- Admin "Members & Plex" section: link Plex usernames (several per member) to members; rename members.
- Plex alerts phase 1 is live: webhook receiver that logs movies started/finished, and a "Plex activity" admin tab. Plex links can use a name, or (better) a typed-in Plex ID, so managed users work; no Plex token is stored.
- Notifications test setup (not live until deployed): installable-app files, a "Turn on notifications" card for members, and an admin Notifications tab for sending marked-as-test messages.
- Automatic checks now also run the project tests.
- Survey replaced with the shorter v2 (13 questions about the old club, a points game and a phone app).
- Site now publishes to GitHub Pages on every merge to `main` (DEC-003).

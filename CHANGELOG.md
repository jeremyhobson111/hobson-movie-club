# Changelog

All notable changes. Format based on Keep a Changelog; versions follow semver.

## [Unreleased]
### Fixed (2026-12-30)
- Your own review on a movie's page keeps its line breaks, the same as it does in the public reviews.

### Fixed (2026-12-29)
- When several people tap at the same moment, the club keeps trying to save instead of saying "The club is busy".

### Changed (2026-12-28)
- This Week shows "Who's rated it" and the week's steps right under this week's movie, with "Last week" below them.
- The poster and title on the Rate page line up with the left edge, with space above the divider line.

### Added (2026-12-15)
- Web addresses in reviews and replies are tappable links (http and https only).

### Fixed (2026-12-15)
- Rows you scroll sideways, like the cast, no longer jump back to the start when the page refreshes itself.

### Added
- IMDb links: tap an actor on a movie's page to open them on IMDb, and an IMDb logo button on movie pages and when picking from your five.
### Fixed
- A movie's page shows its whole story, and short stories no longer stop mid-word.
- Two out-of-date lines on the Admin screens (where members turn on notifications, and the movie list count).
- The Trailer button on This Week now responds to taps (the title area was covering it).
- A movie without a tagline no longer shows the word "null" under it.

### Changed
- Choosing from your five movies is a new design: one movie open with its story, Trailer and Pick side by side, the others as short rows to tap.
- This Week lists people who have rated first.
- When you're all caught up but missed last week's movie, This Week offers a late review of it.
- The person who picked the movie is told "Picked by you".
- While something loads you now see a spinning film reel in the middle of the screen, instead of the word "Loading…".
- "Now showing" now prints a cinema ticket with scores, a Watch on Plex button and a trailer that plays on the ticket.
- This Week's movie is a cinema banner card: scene picture, small trailer button, scores on one line, Watch on Plex, and who picked it with the category.
- A movie's page opens with the same banner edge to edge, then the story and a row of cast photos.
- Trailers play inside the site instead of opening YouTube.
- Movie ratings (G, PG, PG-13, R, NC-17, NR) show as their own lettering.
- The tutorial video and page were remade for the new designs, with new music, and the video now fits in Messenger (under 25 MB).

## [0.1.0] - 2026-12-08
First release. The weekly movie club is live.

### The club
- Weekly rounds: A/B category picking, secret ratings, mystery-review voting, points, season raffle and crown, with reactions, replies and messages to the admin.
- This Week, Movies (with poster wall), Standings, My Stats and Profile screens, plus a practice mode with made-up members.
- 16 badges with medals and an unlock celebration, taste twins, season and year "Wrapped", Golden Ticket.
- Movie search that adds unlisted movies, cast and trailers, and a reminder to add your top 3 favorites.
- A tutorial page with pictures and a narrated video.
- Phone-first design with a wide-screen layout for computers.

### Plex
- Movies are checked and requested through Seerr; "Open Plex" opens the movie in the phone app (Android and iPhone), from the server's own library.
- Finished-watching alerts from Plex.
- A server script that puts picked movies and subtitles in their own Plex library.

### Admin and accounts
- Invite-only email sign-in with a link or code, and branded emails.
- Admin screens inside the club: messages, people and invites, Plex, notifications, club settings and survey results.
- Family survey, push notifications and installable app files.

### Hosting
- Published to GitHub Pages on every merge to `main`; Supabase for data and server functions.

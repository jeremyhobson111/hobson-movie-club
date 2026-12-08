# Roadmap
<!-- Not auto-loaded. Claude does not build things that are not listed here without asking. -->

## v1 (definition of done)
- [x] Family members can log in with email and complete the club survey (questions in docs/areas/survey.md)
- [ ] Rate and review movies the club has watched
- [ ] Movie poster and info shown for each movie (outside lookup service, to be chosen)

## Next
- [x] Practice version of the club: picking, rating, voting, points, raffle, messages (docs/areas/club.md)
- [ ] Family feedback on the rules, and the owner tries practice mode
- [ ] Live version: the steps in docs/areas/club.md
- [ ] Suggest and vote on movies
- [ ] Schedule movie nights (date, host, chosen movie)

## Ideas (not committed)
- Copy each picked movie (and subtitles) into a Hobson Movie Club folder on the Plex server, shown as its own library (being designed)
- "Open Plex" straight to the movie on phones (paused, see STATE)
- Survey results page to help decide the club's rules and structure

## Open questions
- Poster lookup: most services need an API key, which must not sit in public browser code. Decide later (likely a Supabase edge function) and get approval before adding it.
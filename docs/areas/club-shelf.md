# Area: club shelf (picked movies in their own Plex library)

**Status:** `club-picks` deployed 2026-12-07; server not set up yet (DEC-025).

## How it works
- `supabase/functions/club-picks/`: private, read-only list of picked movies (id, title, year). Needs header `x-club-key` matching the `CLUB_PICKS_KEY` secret. Deploy with verify_jwt off.
- `scripts/unraid/club-shelf.sh`: runs on Unraid every 15 minutes. Asks for the list, asks Radarr where each file is, hardlinks (or copies) the video and the subtitle files beside it into `SHELF_DIR`. Picks up upgrades and later subtitles. Movies stay on the shelf for good, even if removed from the main library (so deleting there frees no space while the shelf holds a link).
- Settings: `/boot/config/club-shelf.conf` on the server (template: `club-shelf.conf.example`). Keys never go in the repo.
- Tests: `tests/club-picks.test.mjs`, `tests/club-shelf.test.mjs` (the second needs jq, so it runs in CI, not on Windows).

## Setup (once)
1. Supabase: deploy `club-picks`; add the `CLUB_PICKS_KEY` secret (a long random value).
2. Unraid: create the `hobson_movie_club` folder in the same share as the movies, outside the movie folder.
3. Put `club-shelf.sh` and a filled-in `club-shelf.conf` in `/boot/config/`. `RADARR_ROOT` is Radarr's root folder (Settings > Media Management); `HOST_ROOT` is the Unraid path mapped to it (Docker tab, Radarr, volume mappings).
4. Unraid terminal: `DRY_RUN=1 bash /boot/config/club-shelf.sh` and read what it would do.
5. Install the User Scripts plugin; add a script containing `bash /boot/config/club-shelf.sh`, custom schedule `*/15 * * * *`.
6. Plex: add a Movies library "Hobson Movie Club" pointing at the folder, turn on automatic library scanning, share it with the family. The Plex container must be able to see the folder.

## Gotchas
- Assumes Radarr's one-folder-per-movie layout, and jq and curl on the server.
- Only subtitle files next to the video are taken (not ones in a `Subs` subfolder).

#!/bin/bash
# Puts every movie the club has picked, with its subtitles, into the club's own folder on the Plex server.
# Meant to run on Unraid every 15 minutes (User Scripts plugin). Setup: docs/areas/club-shelf.md
#
# Files are hardlinked (a second name for the same file, no extra space) and only copied if that isn't possible.
# It only ever writes or deletes inside SHELF_DIR; the main library is never changed.
# Settings, including the two keys, live in a file on the server, never in the repo.
#   Try it safely first:  DRY_RUN=1 bash club-shelf.sh

CONFIG="${1:-${CLUB_SHELF_CONFIG:-/boot/config/club-shelf.conf}}"
DRY_RUN="${DRY_RUN:-0}"
VIDEO='mkv|mp4|m4v|avi|mov|ts|wmv'
SUBS='srt|ass|ssa|sub|idx|vtt|smi|sup'

say() { echo "$(date '+%F %T') $*"; }
die() { say "STOPPED: $*"; exit 1; }

command -v curl >/dev/null || die "curl is missing"
command -v jq >/dev/null || die "jq is missing"
[ -f "$CONFIG" ] || die "no settings file at $CONFIG"
# Strip Windows line endings, in case the file was edited on a Windows computer.
source <(tr -d '\r' < "$CONFIG")

for name in CLUB_PICKS_URL CLUB_PICKS_KEY RADARR_URL RADARR_API_KEY RADARR_ROOT HOST_ROOT SHELF_DIR; do
  [ -n "${!name}" ] || die "$name is not set in $CONFIG"
done
RADARR_ROOT="${RADARR_ROOT%/}" HOST_ROOT="${HOST_ROOT%/}" SHELF_DIR="${SHELF_DIR%/}"
[ -d "$HOST_ROOT" ] || die "movie folder $HOST_ROOT not found"
[ -d "$SHELF_DIR" ] || die "club folder $SHELF_DIR not found (create it first)"
case "$SHELF_DIR/" in "$HOST_ROOT"/*) die "the club folder must not be inside the main movie folder" ;; esac
case "$HOST_ROOT/" in "$SHELF_DIR"/*) die "the main movie folder must not be inside the club folder" ;; esac

# Only one run at a time (a big copy can outlast the schedule).
if command -v flock >/dev/null; then
  exec 9>"/tmp/club-shelf.lock"
  flock -n 9 || { say "last run is still going"; exit 0; }
fi

# Link (or copy) one file to the shelf, unless it is already there and unchanged.
put() {
  local src="$1" dest="$2"
  [ "$src" -ef "$dest" ] && return 0
  if [ -f "$dest" ] && [ "$(wc -c < "$src")" = "$(wc -c < "$dest")" ] && [ ! "$src" -nt "$dest" ]; then return 0; fi
  if [ "$DRY_RUN" = 1 ]; then say "would add: $dest"; return 0; fi
  # Build it under a hidden temporary name, so Plex never sees half a file.
  local tmp
  tmp="$(dirname "$dest")/.adding-$$"
  rm -f "$tmp"
  if ln "$src" "$tmp" 2>/dev/null; then
    mv -f "$tmp" "$dest" && say "linked: $dest"
  elif cp -p "$src" "$tmp" && mv -f "$tmp" "$dest"; then
    say "copied (could not link): $dest"
  else
    rm -f "$tmp"; say "FAILED to add: $dest"; return 1
  fi
}

shelve() {
  local video="$1" from folder to file name old stem
  from="$(dirname "$video")"
  # Needs Radarr's usual one-folder-per-movie layout.
  [ "$from" != "$HOST_ROOT" ] || { say "SKIPPED, not in its own folder: $video"; return 1; }
  folder="$(basename "$from")"
  to="$SHELF_DIR/$folder"
  [ "$DRY_RUN" = 1 ] || mkdir -p "$to" || return 1

  put "$video" "$to/$(basename "$video")" || return 1
  for file in "$from"/*; do
    [ -f "$file" ] && [[ "${file,,}" =~ \.($SUBS)$ ]] && put "$file" "$to/$(basename "$file")"
  done

  # A better version usually has a new file name: drop the old video and its subtitles from the shelf.
  for old in "$to"/*; do
    name="$(basename "$old")"
    [ -f "$old" ] && [[ "${name,,}" =~ \.($VIDEO)$ ]] && [ ! -e "$from/$name" ] || continue
    stem="${name%.*}"
    if [ "$DRY_RUN" = 1 ]; then say "would remove old version: $old"; continue; fi
    rm -f -- "$old" && say "removed old version: $old"
    for file in "$to/$stem".*; do
      [ -f "$file" ] && [[ "${file,,}" =~ \.($SUBS)$ ]] && [ ! -e "$from/$(basename "$file")" ] && rm -f -- "$file"
    done
  done
}

picks="$(curl -fsS --max-time 30 -H "x-club-key: $CLUB_PICKS_KEY" "$CLUB_PICKS_URL")" || die "couldn't get the club's list"
ids="$(jq -r '.movies[].tmdbId' <<<"$picks" | tr -d '\r')" || die "the club's list wasn't understood"

failed=0
for id in $ids; do
  movie="$(curl -fsS --max-time 30 -H "X-Api-Key: $RADARR_API_KEY" "${RADARR_URL%/}/api/v3/movie?tmdbId=$id")" || { say "couldn't ask Radarr about movie $id"; failed=1; continue; }
  path="$(jq -r '.[0].movieFile.path // empty' <<<"$movie" | tr -d '\r')"
  # Not downloaded yet (or since removed from Radarr): whatever is already on the shelf stays.
  [ -n "$path" ] || continue
  case "$path" in
    "$RADARR_ROOT"/*) video="$HOST_ROOT${path#"$RADARR_ROOT"}" ;;
    *) say "SKIPPED, not under RADARR_ROOT: $path"; failed=1; continue ;;
  esac
  [ -f "$video" ] || { say "SKIPPED, file not found: $video"; failed=1; continue; }
  shelve "$video" || failed=1
done
exit $failed

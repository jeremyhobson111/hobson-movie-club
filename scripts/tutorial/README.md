# Tutorial video maker (DEC-024)

Records `img/tutorial/tutorial.mp4` and the tutorial page's pictures from **practice mode** (made-up members only).
Not part of the website: nothing here is published.

## What you need (once)
Windows, Google Chrome, Node 22, Python 3.10+, ffmpeg on the PATH. Then, in PowerShell from this folder (`scripts\tutorial`):

1. `npm install` (gets Playwright, which drives Chrome)
2. `python -m venv .venv` then `.venv\Scripts\python -m pip install edge-tts numpy pillow` (the voice, and picture tools)

## Make the video (about 15 minutes, mostly waiting)
Start the site first from the repo root: `python -m http.server 8000`. Then from this folder:

1. `node record.mjs dump out` writes the narration lines (from `beats.mjs`) to `out\beats.json`.
2. `.venv\Scripts\python -I tts.py out` makes the voice files (Microsoft's free "Ava" voice; only changed lines are redone).
3. `node record.mjs record out` plays the whole tutorial in Chrome in real time (about 7 minutes). Any line with FAILED means a tap or scroll missed: fix it in `beats.mjs` and record again.
4. `.venv\Scripts\python -I build.py out <path to music.mp3> out\tutorial.mp4` builds the video (phone frame, chapter titles, captions, music under the voice), kept under 25 MB so it can be sent in Messenger.
5. `.venv\Scripts\python -I stills.py out ..\..\img\tutorial` updates the page's pictures. Copy `out\tutorial.mp4` to `img\tutorial\` once it's approved.

The music is "Backbay Lounge" by Kevin MacLeod (incompetech.com, CC BY 4.0). It isn't stored here; download it from incompetech.com.

## The files
- `beats.mjs`: the script. Each line of narration plus what happens on screen while it plays.
- `record.mjs`, `lib.mjs`: drive Chrome and record the screen. Real posters come from `posters.txt`, story, cast and scene pictures from `movies.json` (copied from our movie lookup), GIF search shows `gifs/`, and nothing reaches the real database.
- `ill/`: drawn phone screens (Add to Home Screen, title cards). `makegifs.mjs` remakes `gifs/`.
- `explore2.mjs`: walk a flow and screenshot it, handy when screens change.

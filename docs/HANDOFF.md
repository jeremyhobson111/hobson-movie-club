# Handoff guide
<!-- For a future maintainer or buyer. Claude keeps this current whenever setup or deploy steps change. -->

## What this is
{{...}}

## Accounts and services (names only, never credentials)
| Service | Purpose | Owner account | Notes |
|---|---|---|---|
| GitHub | source | {{...}} | |
| {{Netlify}} | hosting | {{...}} | |
| {{Supabase}} | database/auth | {{...}} | |

## Environment variables
See `.env.example`. Where each is set: {{local .env / Netlify UI / etc.}}

## Set up from scratch
1. {{clone}}
2. {{install}}
3. {{configure env}}
4. {{run}}

## Deploy
Merging a PR to `main` runs `.github/workflows/pages.yml`, which publishes `index.html`, `css/` and `js/` to GitHub Pages (free, public repo). One-time setup: repo Settings > Pages > Source = "GitHub Actions". Custom domain: hobsonmovieclub.com (set in Settings > Pages, plus DNS at the registrar). Supabase Auth > URL Configuration must list the live site address(es) as redirect URLs.

## Operations
Backups, monitoring, known issues, recurring tasks.
- Updating `club` (since v10, 2026-12-07): deploy a one-line `index.ts` that imports `https://raw.githubusercontent.com/<owner>/<repo>/<commit on main>/supabase/functions/club/index.ts` (verify_jwt off). The code is bundled at deploy time, so nothing is retyped; it needs the repo to be public. Then POST `{"op":"tick"}` to the function and expect `{"ok":true}`.
- Updating `tmdb` (since v13, 2026-12-15): same one-line import of `supabase/functions/tmdb/index.ts` at a commit on main, with verify_jwt **on**.
- The live club runs in the Edge Function `club` (DEC-017). It imports the rule files in `js/club/`, so when deploying it, upload the files with their repo paths (`supabase/functions/club/index.ts` as the entry point, plus `supabase/functions/_shared/seerr.ts` and `js/club/*.js`), verify_jwt off. A `pg_cron` job (`club-tick`) calls it every 5 minutes. `club_history` keeps 60 days of previous club states for undoing mistakes. The movie list comes from the `club-films` function (DEC-018), run hourly at :17 by the `club-films` cron job.
- A daily GitHub job (`keep-supabase-awake.yml`) pings the database so the free-plan project is not paused for inactivity (DEC-005). If it fails, GitHub emails the owner; check the Supabase dashboard.

## License and ownership
{{license, third-party licenses to be aware of}}

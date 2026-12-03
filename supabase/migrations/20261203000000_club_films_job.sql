-- The movie list job (DEC-018): an hourly timer for the `club-films` Edge Function, and a note of movies it
-- looked at and turned down (no scores, a short, a TV movie), so it doesn't spend lookups on them every hour.
create table public.club_films_skipped (
  id text primary key check (char_length(id) between 1 and 40),
  at timestamptz not null default now()
);
alter table public.club_films_skipped enable row level security;
revoke all on public.club_films_skipped from anon, authenticated;
grant select, insert, update, delete on public.club_films_skipped to service_role;

-- Every hour at 17 minutes past (away from the club timer's busy :00). The job itself refuses to run again
-- within 40 minutes, so extra calls can't use up the MDBList quota.
select cron.schedule(
  'club-films',
  '17 * * * *',
  $$ select net.http_post(
       url := 'https://bfpjetztwfcwzcjfxakx.supabase.co/functions/v1/club-films',
       headers := '{"content-type": "application/json"}'::jsonb,
       body := '{}'::jsonb,
       timeout_milliseconds := 120000
     ) $$
);

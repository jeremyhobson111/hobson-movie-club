-- The live club's storage (DEC-017, docs/areas/club-storage.md).
-- The whole club is one JSON record that only the `club` Edge Function (service role) can read or change.
-- Browsers get nothing from these tables: row-level security is on and there are no policies or grants for them.

-- One row, id 1. `version` goes up on every save, so two saves at the same moment can't overwrite each other.
create table public.club_state (
  id         smallint primary key default 1 check (id = 1),
  version    bigint not null default 1,
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

-- The previous state on every save, kept 60 days: an undo button if a bug or a mistake scrambles something.
create table public.club_history (
  id        bigint generated always as identity primary key,
  version   bigint not null,
  data      jsonb not null,
  saved_at  timestamptz not null default now()
);
create index club_history_saved_idx on public.club_history (saved_at desc);

create function public.club_keep_history() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  insert into public.club_history (version, data) values (old.version, old.data);
  delete from public.club_history where saved_at < now() - interval '60 days';
  return new;
end;
$$;

create trigger club_state_history
  before update on public.club_state
  for each row execute function public.club_keep_history();

-- The real movie list, one row per movie. `data` is the movie as the rules expect it
-- ({ id, tmdbId, title, year, runtime, genres, directors, actors, tags, critic, audience, fame, ... }).
create table public.club_films (
  id         text primary key check (char_length(id) between 1 and 40),
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.club_state   enable row level security;
alter table public.club_history enable row level security;
alter table public.club_films   enable row level security;

-- Belt and braces: even if a policy were added by mistake, the browser roles have no table rights.
revoke all on public.club_state, public.club_history, public.club_films from anon, authenticated;
grant select, insert, update on public.club_state to service_role;
grant select, insert, delete on public.club_history to service_role;
grant select, insert, update, delete on public.club_films to service_role;
revoke execute on function public.club_keep_history() from public, anon, authenticated;

-- The timer: every 5 minutes, ask the club function to run whatever is due (opening the week, the Tuesday
-- auto-pick, reminders, scores, the reveal, Plex checks). This call needs no password because it can only
-- make the club catch up to the real time; it can't make anything happen early or change anyone's data.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'club-tick',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://bfpjetztwfcwzcjfxakx.supabase.co/functions/v1/club',
       headers := '{"content-type": "application/json"}'::jsonb,
       body := '{"op": "tick"}'::jsonb,
       timeout_milliseconds := 30000
     ) $$
);

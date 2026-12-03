-- Optional profile pictures: one small JPEG per member, kept out of the club record so views and history stay
-- small. Only the `club` function (service role) can read or write; it only sends them to club members.
create table public.club_avatars (
  member_id  uuid primary key references auth.users (id) on delete cascade,
  image      text not null check (char_length(image) <= 60000 and image like 'data:image/jpeg;base64,%'),
  updated_at timestamptz not null default now()
);
alter table public.club_avatars enable row level security;
revoke all on public.club_avatars from anon, authenticated;
grant select, insert, update, delete on public.club_avatars to service_role;

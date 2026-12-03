-- The `club` function reads who is an admin and the member list with the server key, but those tables never
-- granted the server role anything (auto-expose is off), so every admin was told "Admins only". Read only.
grant select on public.admins, public.members to service_role;

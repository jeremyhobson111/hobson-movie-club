-- The club function matches Plex "finished watching" events to members, so it needs to read the linked
-- accounts. Read only. (plex_events was already readable by the server role.)
grant select on public.plex_accounts to service_role;

// Entry point for the movie list job (see handler.ts). Deploy with verify_jwt OFF: the hourly timer calls it
// without a login, and the handler refuses to do anything if it ran in the last 40 minutes.
// Secrets it uses already exist: TMDB_READ_TOKEN, MDBLIST_API_KEY, plus Supabase's built-in ones.
import { makeHandler } from "./handler.ts";

Deno.serve(makeHandler({ env: (name) => Deno.env.get(name), fetch, now: () => Date.now() }));

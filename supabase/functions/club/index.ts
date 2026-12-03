// Entry point: wires the real clock, randomness and push library into the handler (see handler.ts).
// Deploy with verify_jwt OFF: the 5-minute timer calls it without a login, and handler.ts checks every
// member's login itself. Secrets it uses already exist: SEERR_URL, SEERR_API_KEY, the VAPID keys, and
// Supabase's built-in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY.
import webpush from "npm:web-push@3.6.7";
import { makeHandler } from "./handler.ts";

const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
const subject = Deno.env.get("VAPID_SUBJECT");
if (publicKey && privateKey && subject) webpush.setVapidDetails(subject, publicKey, privateKey);

// Draws, the raffle and auto-picks use the system's secure randomness.
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

Deno.serve(
  makeHandler({
    env: (name) => Deno.env.get(name),
    fetch,
    send: (sub, payload, opts) => webpush.sendNotification(sub, payload, opts),
    now: () => Date.now(),
    rng,
  }),
);

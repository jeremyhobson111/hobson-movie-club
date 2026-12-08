// Entry point (see handler.js). Deploy with verify_jwt OFF: the server script has no login, only its own key.
import { makeHandler } from "./handler.js";

Deno.serve(makeHandler({ env: (name: string) => Deno.env.get(name), fetch }));

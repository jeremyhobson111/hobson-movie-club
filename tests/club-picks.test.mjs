import test from "node:test";
import assert from "node:assert/strict";
import { makeHandler } from "../supabase/functions/club-picks/handler.js";

const env = (n) => ({ CLUB_PICKS_KEY: "secret", SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "service" })[n];
const asked = [];
const fetch = async (url) => {
  asked.push(url);
  const body = url.includes("club_state")
    ? [{ data: { rounds: [{ filmId: "11" }, { filmId: null }, { filmId: "11" }] } }]
    : [{ data: { id: "11", tmdbId: 11, title: "Made Up Movie", year: 1999, story: "not sent" } }];
  return new Response(JSON.stringify(body));
};
const call = (key, method = "GET") => makeHandler({ env, fetch })(new Request("https://f.test", { method, headers: key ? { "x-club-key": key } : {} }));

test("refuses callers without the right key", async () => {
  assert.equal((await call()).status, 401);
  assert.equal((await call("wrong!")).status, 401);
  assert.equal((await makeHandler({ env: () => undefined, fetch })(new Request("https://f.test"))).status, 401);
  assert.equal(asked.length, 0);
});

test("lists each picked movie once, with only its id, title and year", async () => {
  const res = await call("secret");
  assert.deepEqual(await res.json(), { movies: [{ tmdbId: 11, title: "Made Up Movie", year: 1999 }] });
  assert.ok(asked[1].endsWith("id=in.(11)"));
});

test("only reads", async () => assert.equal((await call("secret", "POST")).status, 405));

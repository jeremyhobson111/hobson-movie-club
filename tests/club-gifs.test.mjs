// GIF search: reading KLIPY's answer, and refusing GIFs from anywhere else.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readGifs, isKlipyUrl, findGifs } from "../js/club/gifs.js";

const file = (name) => ({ url: `https://static.klipy.com/ii/abc/${name}`, width: 200, height: 150, size: 1000 });
const SAMPLE = { result: true, data: { has_next: true, data: [
  { slug: "popcorn-1", title: "Popcorn", file: { sm: { webp: file("sm.webp"), gif: file("sm.gif") }, md: { webp: file("md.webp"), gif: file("md.gif") } } },
  { slug: "no-webp", title: "Old", file: { xs: { gif: file("xs.gif") }, md: { gif: file("md.gif") } } },
  { slug: "elsewhere", title: "Bad host", file: { sm: { webp: { url: "https://evil.example/x.webp" } }, md: { webp: { url: "https://evil.example/y.webp" } } } },
] } };

test("KLIPY results become small previews plus a medium GIF, in KLIPY's order", () => {
  const { gifs, more } = readGifs(SAMPLE);
  assert.equal(more, true);
  assert.deepEqual(gifs.map((g) => g.slug), ["popcorn-1", "no-webp"]);
  assert.match(gifs[0].preview, /sm\.webp$/);
  assert.match(gifs[0].url, /md\.webp$/);
  assert.match(gifs[1].preview, /xs\.gif$/);
});

test("odd or empty answers don't break the picker", () => {
  assert.deepEqual(readGifs(null), { gifs: [], more: false });
  assert.deepEqual(readGifs({ data: { data: "nope" } }), { gifs: [], more: false });
});

test("only KLIPY's own picture links are accepted", () => {
  assert.ok(isKlipyUrl("https://static.klipy.com/ii/a/b.gif"));
  assert.ok(!isKlipyUrl("http://static.klipy.com/ii/a/b.gif"));
  assert.ok(!isKlipyUrl("https://static.klipy.com.evil.example/b.gif"));
  assert.ok(!isKlipyUrl("javascript:alert(1)"));
});

test("an empty search asks for trending; a word asks for search, with the family filter", async () => {
  const urls = [];
  const fetcher = async (u) => { urls.push(new URL(u)); return { ok: true, status: 200, json: async () => SAMPLE }; };
  await findGifs("", 1, { key: "K", fetcher });
  await findGifs(" mind blown ", 2, { key: "K", fetcher });
  assert.equal(urls[0].pathname, "/api/v1/K/gifs/trending");
  assert.equal(urls[1].pathname, "/api/v1/K/gifs/search");
  assert.equal(urls[1].searchParams.get("q"), "mind blown");
  assert.equal(urls[1].searchParams.get("page"), "2");
  assert.equal(urls[1].searchParams.get("content_filter"), "medium");
});

test("a busy hour gets a friendly message", async () => {
  const fetcher = async () => ({ ok: false, status: 429 });
  await assert.rejects(findGifs("x", 1, { key: "K", fetcher }), /Too many GIF searches/);
});

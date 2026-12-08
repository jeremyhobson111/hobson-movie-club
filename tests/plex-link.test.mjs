import test from "node:test";
import assert from "node:assert/strict";
import { deviceKind, openIosApp, plexTargets, PLEX_WEB } from "../js/club/plex-link.js";

test("tells Android, iPhone, iPad and computers apart", () => {
  assert.equal(deviceKind("Mozilla/5.0 (Linux; Android 10; K)", 5), "android");
  assert.equal(deviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), "ios");
  assert.equal(deviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "ios");
  assert.equal(deviceKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), "other");
  assert.equal(deviceKind("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0), "other");
});

test("Android link falls back to Plex on the web", () => {
  const { android } = plexTargets(null);
  assert.ok(android.includes("package=com.plexapp.android"));
  assert.ok(android.includes(`S.browser_fallback_url=${encodeURIComponent(PLEX_WEB)};`));
});

test("a movie's Plex address becomes links straight to that movie", () => {
  const url = "https://app.plex.tv/desktop#!/server/abc123/details?key=%2Flibrary%2Fmetadata%2F42";
  const to = plexTargets(url);
  const path = "preplay/?metadataKey=%2Flibrary%2Fmetadata%2F42&metadataType=1&server=abc123";
  assert.equal(to.web, url);
  assert.equal(to.ios, `plex://${path}`);
  assert.ok(to.android.startsWith("intent:plex://server://abc123/com.plexapp.plugins.library/library/metadata/42#Intent;package="));
  assert.equal(new URL(to.android).href, to.android); // the browser must not rewrite it
  assert.ok(to.android.includes(encodeURIComponent(url)));
});

function fakeWindow() {
  const on = {};
  const listen = { addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; } };
  const win = { ...listen, document: { ...listen, hidden: false }, location: { href: "" }, on };
  win.setTimeout = (f) => { win.timer = f; return 1; };
  win.clearTimeout = () => { win.timer = null; };
  return win;
}

test("iPhone: asks for the app, then goes to the web if nothing happened", () => {
  const win = fakeWindow();
  openIosApp(win);
  assert.equal(win.location.href, "plex://");
  win.timer();
  assert.equal(win.location.href, PLEX_WEB);
});

test("iPhone: stays put once the app has taken over", () => {
  const win = fakeWindow();
  openIosApp(win);
  win.document.hidden = true;
  win.on.visibilitychange();
  assert.equal(win.timer, null);
  assert.equal(win.location.href, "plex://");
});

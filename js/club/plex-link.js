// "Open Plex": try the Plex app on phones and tablets, otherwise (or if that fails) Plex on the web.
export const PLEX_WEB = "https://app.plex.tv/";

// Where to send someone for one movie. `movieUrl` is that movie's Plex web address from Seerr
// (".../#!/server/<id>/details?key=<movie>"), or nothing, which means just open Plex.
export function plexTargets(movieUrl) {
  const web = /^https:\/\//.test(movieUrl ?? "") ? movieUrl : PLEX_WEB;
  const found = web.match(/\/server\/([\w-]+)\/details\?(?:[^#]*&)?key=([^&#]+)/);
  const path = found ? `preplay/?metadataKey=${encodeURIComponent(decodeURIComponent(found[2]))}&metadataType=1&server=${found[1]}` : "";
  // Android wants a different movie address from iPhone. It goes after "intent:" whole: written the usual
  // "intent://...;scheme=plex" way, Chrome would drop the colon in "server://".
  const movie = found ? `plex://server://${found[1]}/com.plexapp.plugins.library${decodeURIComponent(found[2])}` : "plex://";
  return {
    web,
    ios: `plex://${path}`,
    // Chrome on Android opens the app itself, or goes to the fallback address if it can't.
    android: `intent:${movie}#Intent;package=com.plexapp.android;S.browser_fallback_url=${encodeURIComponent(web)};end`,
  };
}

export function deviceKind(userAgent = "", touchPoints = 0) {
  if (/android/i.test(userAgent)) return "android";
  // iPads say they are Macs; a touch screen gives them away.
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) return "ios";
  return "other";
}

// iPhones have no built-in fallback: ask for the app, and go to the web if we're still on screen shortly after.
export function openIosApp(win, { ios, web } = plexTargets(), waitMs = 2500) {
  const doc = win.document;
  const cancel = () => {
    win.clearTimeout(timer);
    doc.removeEventListener("visibilitychange", cancel);
    win.removeEventListener("pagehide", cancel);
  };
  const timer = win.setTimeout(() => {
    cancel();
    if (!doc.hidden) win.location.href = web;
  }, waitMs);
  doc.addEventListener("visibilitychange", cancel);
  win.addEventListener("pagehide", cancel);
  win.location.href = ios;
}

// "Open Plex": try the Plex app on phones and tablets, otherwise (or if that fails) Plex on the web.
export const PLEX_WEB = "https://app.plex.tv/";

// Chrome on Android opens the app itself, or goes to the fallback address if it can't.
export const PLEX_ANDROID = `intent://#Intent;scheme=plex;package=com.plexapp.android;S.browser_fallback_url=${encodeURIComponent(PLEX_WEB)};end`;

export function deviceKind(userAgent = "", touchPoints = 0) {
  if (/android/i.test(userAgent)) return "android";
  // iPads say they are Macs; a touch screen gives them away.
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) return "ios";
  return "other";
}

// iPhones have no built-in fallback: ask for the app, and go to the web if we're still on screen shortly after.
export function openIosApp(win, waitMs = 2500) {
  const doc = win.document;
  const cancel = () => {
    win.clearTimeout(timer);
    doc.removeEventListener("visibilitychange", cancel);
    win.removeEventListener("pagehide", cancel);
  };
  const timer = win.setTimeout(() => {
    cancel();
    if (!doc.hidden) win.location.href = PLEX_WEB;
  }, waitMs);
  doc.addEventListener("visibilitychange", cancel);
  win.addEventListener("pagehide", cancel);
  win.location.href = "plex://";
}

// Tiny DOM builder shared by the pages. Text is always set as text (never innerHTML),
// so anything typed by people or returned by TMDB can't inject markup.
export function h(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  for (const k of kids.flat()) if (k != null) el.append(k);
  return el;
}

// The spinning film reel shown while something loads. Screen readers hear "Loading".
export const spinner = () => h("div", { className: "spinner", role: "status", ariaLabel: "Loading" });

// Rows that scroll sideways (the cast, for one) would jump back to the start on every redraw. Remember each one
// that has been scrolled, by its class and its place among rows with that class, and put it back afterwards.
export function sidewaysScroll(root) {
  const seen = {};
  const kept = [];
  for (const el of root.querySelectorAll("*")) {
    const key = el.className;
    if (typeof key !== "string") continue;
    const i = (seen[key] = (seen[key] ?? -1) + 1);
    if (el.scrollLeft > 0) kept.push([key, i, el.scrollLeft]);
  }
  return kept;
}
export function restoreSideways(root, kept) {
  for (const [key, i, left] of kept) {
    const el = [...root.querySelectorAll("*")].filter((x) => x.className === key)[i];
    if (el) el.scrollLeft = left;
  }
}

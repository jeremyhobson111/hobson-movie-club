// The small page helpers shared by every screen.
import test from "node:test";
import assert from "node:assert/strict";
import { sidewaysScroll, restoreSideways } from "../js/dom.js";

// A pretend page: just enough of querySelectorAll for these helpers.
const page = (els) => ({ querySelectorAll: () => els });
const el = (className, scrollLeft = 0) => ({ className, scrollLeft });

test("a redraw puts sideways-scrolled rows back where they were", () => {
  const before = page([el("cast", 240), el("people"), el("cast", 0), el("filmstrip", 30)]);
  const kept = sidewaysScroll(before);
  const after = [el("cast"), el("people"), el("cast"), el("filmstrip")];
  restoreSideways(page(after), kept);
  assert.deepEqual(after.map((x) => x.scrollLeft), [240, 0, 0, 30]);
});

test("a row that no longer exists is skipped", () => {
  const kept = sidewaysScroll(page([el("cast", 100)]));
  assert.doesNotThrow(() => restoreSideways(page([el("people")]), kept));
});

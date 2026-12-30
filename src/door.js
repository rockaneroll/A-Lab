// Every page begins and ends as the same straight lines, so walking from one to
// the next looks like the lines rearranging themselves.
import { calm } from "./loop.js";
import { framed, walk } from "./walk.js";

const OPEN = 1.5, SHUT = 0.45; // seconds
let at = 0, leaving = null;

const smooth = (x) => x * x * x * (x * (6 * x - 15) + 10);

/** Call once a frame. Returns 0 (straight lines) to 1 (the piece). */
export function door(dt) {
  if (calm()) return 1;
  at = leaving ? Math.max(0, at - dt / SHUT) : Math.min(1, at + dt / OPEN);
  return smooth(at);
}

addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href]");
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.origin !== location.origin) { if (framed) link.target = "_top"; return; }
  event.preventDefault();
  if (leaving) return;
  if (calm()) return walk(link.href);
  leaving = link.href;
  document.body.classList.add("leaving");
  setTimeout(() => walk(leaving), SHUT * 1000 * at);
});

// Back from the next page: open again.
addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  at = 0;
  leaving = null;
  document.body.classList.remove("leaving");
});

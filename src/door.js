// Every page begins and ends as the same straight lines, so walking from one to
// the next looks like the lines rearranging themselves.
import { calm } from "./loop.js";
import { SHUT, framed, shown, walk } from "./walk.js";

const OPEN = 1.5; // seconds
let leaving = false;

const smooth = (x) => x * x * x * (x * (6 * x - 15) + 10);

/** A door: call it once a frame. It returns 0 (straight lines) to 1 (the piece), and opens no further while it has to wait. */
export function hinge() {
  let at = 0;
  return (dt, wait = false) => {
    if (calm()) return 1;
    if (leaving) at = Math.max(0, at - dt / SHUT);
    else if (shown() && !wait) at = Math.min(1, at + dt / OPEN);
    return smooth(at);
  };
}
/** The door of the page. */
export const door = hinge();

addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href]");
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.origin !== location.origin) { if (framed) link.target = "_top"; return; }
  event.preventDefault();
  walk(link.href);
});

/** Another page has been asked for: the lines go straight. */
addEventListener("leave", () => {
  leaving = true;
  document.body.classList.add("leaving");
});
// Back from the next page: open again.
addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  leaving = false;
  document.body.classList.remove("leaving");
});

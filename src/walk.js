// From one page to the next without a break in the music. The page that was opened first stays, and keeps the band.
// Every other page opens on top of it, in a frame that fills the window. The address, the title, Back, Forward and
// Reload are those of plain pages, and without this file the links are plain links.
import { player } from "../experiments/waveless/player.js";
import { calm } from "./loop.js";
import { turn } from "./turn.js";

export const SHUT = 0.45; // seconds a page has to straighten its lines before the next one takes its place

const host = window.frameElement?.lab; // what the first page lends to the one on top of it
if (host) host.known = true;
export const framed = Boolean(host);
/** Whether the page is in view, and not still loading behind the one before it. */
export const shown = () => !host || host.shown;

/** Goes to another page of the lab. */
export const walk = host?.walk ?? go;

/** What the address of the page says after its "#", and how it is told to say something else. `keep` leaves the last one for Back. */
export const marked = host?.marked ?? (() => location.hash);
export const mark = host?.mark ?? ((end, keep) => history[keep ? "pushState" : "replaceState"](null, "", location.pathname + location.search + end));

const place = ({ pathname }) => pathname.replace(/index\.html$/, "");
const own = { place: place(location), title: document.title };
let on = null, coming = null; // the page on top, and the one that is still loading
let finish = null; // ends the turn that is under way
let shut = 0, ready = null, frame; // seconds until the page in view has straightened its lines, and what comes then

function go(href) {
  // The address is about to be another page's. What the first page still has to load, its icon say, stays where it was.
  if (!document.querySelector("base")) document.head.prepend(Object.assign(document.createElement("base"), { href: location.href }));
  if (place(new URL(href, location.href)) !== place(location)) history.pushState(null, "", href);
  show();
}
if (!host) addEventListener("popstate", show);

/** The first page hears what a browser tells a page that it keeps. */
const tell = (kind) => dispatchEvent(new PageTransitionEvent(kind, { persisted: true }));

/** Counts the seconds the way loop() does, so that a page that is slow to draw gets to straighten its lines as well. */
function count(last = performance.now()) {
  frame = requestAnimationFrame((now) => {
    shut -= Math.min(Math.max(now - last, 0) / 1000, 0.05);
    if (shut > 0) count(now);
    else ready?.();
  });
}
/** Does it as soon as the page in view has straightened its lines. */
function then(next) {
  if (shut > 0) ready = next;
  else next();
}

/** Shows the page that the address names. */
function show() {
  finish?.();
  if (on && !coming && place(new URL(on.src)) === place(location)) return on.contentWindow.dispatchEvent(new Event("hashchange")); // the same one, marked otherwise
  const leaving = coming;
  cancelAnimationFrame(frame);
  coming?.remove();
  coming = ready = null;
  const home = place(location) === own.place;
  if (home && !on) return leaving && tell("pageshow"); // it was about to leave, and stays
  (on?.contentWindow ?? window).dispatchEvent(new Event("leave"));
  shut = calm() ? 0 : SHUT;
  if (shut) count();
  if (home) return then(() => {
    const old = on;
    on = null;
    document.body.classList.remove("covered");
    document.title = own.title;
    focus();
    finish = turn({ from: old.contentDocument, to: document, top: old, open: () => tell("pageshow"), done() { finish = null; old.remove(); } });
  });
  const next = coming = document.createElement("iframe"), lab = next.lab = { walk: go, player, marked, mark };
  next.allowFullscreen = true;
  next.addEventListener("load", () => {
    if (next !== coming) return;
    if (!lab.known) return location.reload(); // no page of this lab: it gets the window to itself
    then(() => {
      const old = on;
      if (!old) tell("pagehide");
      [on, coming] = [next, null];
      document.title = next.title = next.contentDocument.title;
      next.classList.add("open");
      next.contentWindow.focus();
      finish = turn({
        from: old?.contentDocument ?? document, to: next.contentDocument, top: next, open() { lab.shown = true; },
        done() { finish = null; old?.remove(); document.body.classList.add("covered"); },
      });
    });
  });
  next.src = location.href;
  document.body.append(next);
}

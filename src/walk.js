// From one page to the next without a break in the music. The page that was opened first stays, and keeps the band.
// Every other page opens on top of it, in a frame that fills the window. The address, the title, Back, Forward and
// Reload are those of plain pages, and without this file the links are plain links.
import { player } from "../experiments/waveless/player.js";

const host = window.frameElement?.lab; // what the first page lends to the one on top of it
if (host) host.known = true;
export const framed = Boolean(host);

/** Goes to another page of the lab. */
export const walk = host?.walk ?? go;

const place = ({ pathname }) => pathname.replace(/index\.html$/, "");
const own = { place: place(location), title: document.title };
let on = null, coming = null; // the page on top, and the one that is still loading

function go(href) {
  // The address is about to be another page's. What the first page still has to load, its icon say, stays where it was.
  if (!document.querySelector("base")) document.head.prepend(Object.assign(document.createElement("base"), { href: location.href }));
  if (place(new URL(href, location.href)) !== place(location)) history.pushState(null, "", href);
  show();
}
if (!host) addEventListener("popstate", show);

/** Shows the page that the address names. */
function show() {
  coming?.remove();
  coming = null;
  if (place(location) === own.place) {
    on?.remove();
    on = null;
    document.body.classList.remove("covered");
    document.title = own.title;
    focus();
    // The first page hears what a browser tells a page that it has kept.
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    return;
  }
  const next = coming = document.createElement("iframe"), lab = next.lab = { walk: go, player };
  next.allowFullscreen = true;
  next.addEventListener("load", () => {
    if (next !== coming) return;
    if (!lab.known) return location.reload(); // no page of this lab: it gets the window to itself
    if (!on) dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    on?.remove();
    [on, coming] = [next, null];
    document.title = next.title = next.contentDocument.title;
    document.body.classList.add("covered");
    next.classList.add("open");
    next.contentWindow.focus();
  });
  next.src = location.href;
  document.body.append(next);
}

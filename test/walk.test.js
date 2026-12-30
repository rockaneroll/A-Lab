import assert from "node:assert/strict";
import { test } from "node:test";

/** The first page of a visit, opened at this address, in a browser that is only as real as walk.js needs it. */
async function visit(pathname) {
  const window = new EventTarget(), trail = [pathname], heard = [], frames = [], classes = new Set();
  let at = 0, reloads = 0;
  const base = "https://lab.test", location = { get pathname() { return trail[at]; }, get href() { return base + trail[at]; }, reload: () => reloads++ };
  const list = (set) => ({ add: (name) => set.add(name), remove: (name) => set.delete(name), contains: (name) => set.has(name) });
  Object.assign(globalThis, {
    window: {}, location, focus() {}, PageTransitionEvent: Event,
    addEventListener: window.addEventListener.bind(window), dispatchEvent: window.dispatchEvent.bind(window),
    history: { pushState(_, __, href) { trail.splice(++at, Infinity, new URL(href, location.href).pathname); } },
    document: {
      title: "First", head: { prepend(base) { this.base = base; } }, querySelector: () => document.head.base, body: { classList: list(classes), append: (frame) => frames.push(frame) },
      createElement: () => Object.assign(new EventTarget(), { classList: list(new Set()), contentWindow: { focus() {} }, remove() { frames.splice(frames.indexOf(this), 1); } }),
    },
  });
  for (const kind of ["pagehide", "pageshow"]) addEventListener(kind, () => heard.push(kind));
  const { walk } = await import(`../src/walk.js?${Math.random()}`);
  return {
    walk, heard, frames, classes, trail, reloads: () => reloads,
    /** The page that was asked for last arrives. */
    arrive(title, known = true) { const frame = frames.at(-1); frame.lab.known = known; frame.contentDocument = { title }; frame.dispatchEvent(new Event("load")); return frame; },
    back() { at--; window.dispatchEvent(new Event("popstate")); },
  };
}

test("the first page stays under the others, and Back finds it as it was", async () => {
  const { walk, arrive, back, heard, frames, classes, trail } = await visit("/");
  walk("https://lab.test/experiments/marble/index.html");
  assert.ok(!classes.has("covered"), "it is seen until the next page is there");
  const marble = arrive("Marble");
  assert.ok(classes.has("covered") && marble.classList.contains("open"));
  assert.equal(document.title, "Marble");
  assert.equal(document.head.base.href, "https://lab.test/", "what the first page loads late is still looked for beside it");
  marble.lab.walk("https://lab.test/experiments/prism/index.html");
  assert.equal(frames.length, 2);
  arrive("Prism");
  assert.equal(frames.length, 1, "a page that is left is gone");
  assert.equal(marble.lab.player, frames[0].lab.player, "both were lent the same player");
  assert.deepEqual(heard, ["pagehide"]);
  back();
  assert.equal(frames.at(-1).src, "https://lab.test/experiments/marble/index.html");
  assert.equal(frames.length, 2);
  back();
  assert.equal(frames.length, 0, "also the one that was still loading");
  assert.ok(!classes.has("covered"));
  assert.equal(document.title, "First");
  assert.deepEqual(heard, ["pagehide", "pageshow"]);
  assert.equal(trail.length, 3);
});

test("a link home finds the page that was opened without its file name", async () => {
  const { walk, arrive, frames, heard, trail } = await visit("/A-Lab/");
  walk("https://lab.test/A-Lab/experiments/marble/index.html");
  arrive("Marble").lab.walk("https://lab.test/A-Lab/index.html");
  assert.equal(frames.length, 0);
  assert.deepEqual(heard, ["pagehide", "pageshow"]);
  walk("https://lab.test/A-Lab/index.html");
  assert.equal(trail.length, 3, "a link to the page itself adds no step");
});

test("a page that is not of this lab gets the window to itself", async () => {
  const { walk, arrive, classes, reloads } = await visit("/");
  walk("https://lab.test/elsewhere.html");
  arrive("Elsewhere", false);
  assert.equal(reloads(), 1);
  assert.ok(!classes.has("covered"));
});

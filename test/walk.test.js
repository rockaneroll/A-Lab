import assert from "node:assert/strict";
import { test } from "node:test";

/** The first page of a visit, opened at this address, in a browser that is only as real as walk.js needs it. With `moves` its clock is the test's. */
async function visit(pathname, moves) {
  const window = new EventTarget(), trail = [pathname], heard = [], frames = [], classes = new Set(), pen = new Proxy({}, { get: () => () => {}, set: () => true });
  let clock = 0, due = [];
  moves?.mock.method(performance, "now", () => clock);
  let at = 0, reloads = 0;
  const base = "https://lab.test", part = (name) => new URL(base + trail[at])[name];
  const location = { get pathname() { return part("pathname"); }, get search() { return part("search"); }, get hash() { return part("hash"); }, get href() { return base + trail[at]; }, reload: () => reloads++ };
  const list = (set) => ({ add: (name) => set.add(name), remove: (name) => set.delete(name), contains: (name) => set.has(name) });
  Object.assign(globalThis, {
    window: { dispatchEvent: (event) => window.dispatchEvent(event) }, location, focus() {}, PageTransitionEvent: Event, matchMedia: () => ({ matches: !moves }), innerWidth: 1000, innerHeight: 800, devicePixelRatio: 1,
    requestAnimationFrame: (draw) => due.push(draw), cancelAnimationFrame() { due = []; }, getComputedStyle: () => ({ getPropertyValue: (name) => (name === "--pitch" ? "9" : "#00539b") }),
    addEventListener: window.addEventListener.bind(window), dispatchEvent: window.dispatchEvent.bind(window),
    history: {
      pushState(_, __, href) { const next = new URL(href, location.href).href.slice(base.length); trail.splice(++at, Infinity, next); },
      replaceState(_, __, href) { trail[at] = new URL(href, location.href).href.slice(base.length); },
    },
    document: {
      title: "First", baseURI: base + pathname, head: { prepend(base) { this.base = base; } }, querySelector: (name) => (name === "base" ? document.head.base : null), querySelectorAll: () => [], body: { classList: list(classes), append: (frame) => frames.push(frame) },
      createElement: (name) => Object.assign(new EventTarget(), { name, style: {}, getContext: () => pen, classList: list(new Set()), told: [], contentWindow: { focus() {}, dispatchEvent({ type }) { frames.at(-1).told.push(type); } }, remove() { frames.splice(frames.indexOf(this), 1); } }),
    },
  });
  for (const kind of ["pagehide", "pageshow"]) addEventListener(kind, () => heard.push(kind));
  const { walk, mark, marked } = await import(`../src/walk.js?${Math.random()}`);
  return {
    walk, mark, marked, heard, frames, classes, trail, reloads: () => reloads,
    /** The page that was asked for last arrives. */
    arrive(title, known = true) { const frame = frames.at(-1); frame.lab.known = known; frame.contentDocument = { title, baseURI: frame.src, querySelector: () => null, querySelectorAll: () => [] }; frame.dispatchEvent(new Event("load")); return frame; },
    /** Time goes by, sixty frames a second. */
    pass(seconds) { for (const until = clock + 1000 * seconds; clock < until; ) { clock += 1000 / 60; const now = due; due = []; for (const draw of now) draw(clock); } },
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

/** How much of the window a frame leaves free on the left and on the right, in pixels. */
const free = ({ style }) => style.clipPath.match(/inset\(0 (.+)px 0 (.+)px\)/).slice(1).map(Number).reverse();

test("a page straightens its lines before the next one is drawn over it, from the side its number is on", async (t) => {
  const { walk, arrive, pass, frames, classes } = await visit("/", t);
  walk("https://lab.test/experiments/marble/index.html");
  const marble = arrive("Marble");
  pass(0.4);
  assert.ok(!marble.classList.contains("open"), "it is there, but the lines of the first page are not straight yet");
  pass(0.2);
  assert.ok(marble.classList.contains("open") && marble.lab.shown);
  assert.ok(!classes.has("covered"), "the first page is still seen beside it");
  const [left, right] = free(marble);
  assert.ok(left === 0 && right > 0 && right < 1000, "a higher number comes from the left, whatever address the first page has by now");
  pass(1);
  assert.ok(classes.has("covered"));
  assert.equal(marble.style.clipPath, "");
  assert.deepEqual(frames.map(({ name }) => name), ["iframe"], "nothing is left of the turn");

  marble.lab.walk("https://lab.test/experiments/chladni/index.html");
  const chladni = arrive("Chladni");
  pass(0.6);
  assert.equal(frames.filter(({ name }) => name === "iframe").length, 2);
  assert.ok(free(chladni)[0] > 0 && free(chladni)[1] === 0, "a lower one from the right");
  pass(1);
  assert.deepEqual(frames, [chladni]);
});

test("whoever walks on in the middle of a turn finds it done, and is never led astray", async (t) => {
  const { walk, arrive, back, pass, frames, classes, heard } = await visit("/", t);
  walk("https://lab.test/experiments/marble/index.html");
  const marble = arrive("Marble");
  pass(0.6);
  back();
  assert.ok(classes.has("covered") && marble.style.clipPath === "", "the turn is over at once");
  pass(0.6);
  assert.ok(!classes.has("covered") && free(marble)[0] === 0 && free(marble)[1] > 0, "and the page that goes is wiped off from the right");
  pass(1);
  assert.deepEqual([frames.length, document.title], [0, "First"]);
  assert.deepEqual(heard, ["pagehide", "pageshow"]);

  walk("https://lab.test/experiments/marble/index.html");
  back();
  pass(2);
  assert.deepEqual([frames.length, classes.size], [0, 0], "someone who turns back at the door stays on the first page");
});

test("a page says more of its address after a #, and Back goes through what it has said", async () => {
  const { walk, mark, marked, arrive, back, heard, frames, trail } = await visit("/");
  mark("#0001");
  mark("#0002", true);
  assert.deepEqual(trail, ["/#0001", "/#0002"]);
  back();
  assert.equal(marked(), "#0001");
  assert.deepEqual([heard, frames], [[], []], "nobody has come or gone");
  walk("https://lab.test/experiments/marble/index.html");
  arrive("Marble");
  back();
  assert.equal(marked(), "#0001");
  assert.deepEqual(heard, ["pagehide", "pageshow"]);
});

test("a home page on top of another writes into the address of the window, and hears when it has changed", async () => {
  const { walk, arrive, back, frames, trail } = await visit("/experiments/marble/");
  walk("https://lab.test/index.html");
  const { lab, told } = arrive("Home");
  lab.mark("#0001");
  lab.mark("#0002", true);
  assert.deepEqual(trail.slice(1), ["/index.html#0001", "/index.html#0002"]);
  back();
  assert.equal(lab.marked(), "#0001");
  assert.deepEqual(told, ["hashchange"]);
  assert.equal(frames.length, 1, "it is not loaded again");
});

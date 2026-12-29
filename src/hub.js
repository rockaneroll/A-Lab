import "./names.js";
import { door } from "./door.js";
import { field, GLYPHS } from "./hub.glsl.js";
import { lines } from "./lines.js";
import { calm, loop } from "./loop.js";
import { experiments, site } from "./site.js";

const canvas = document.querySelector("canvas");
const about = document.querySelector("#about");
document.querySelector("#source").href = site.source;

// Point at a name and the lines turn into that piece.
const morph = { from: 0, to: 0, mix: 1, want: 0 };
const welcome = about.textContent;
experiments.forEach(({ line, glyph }, i) => {
  const link = document.querySelectorAll("#names a")[i];
  const point = (shape, text) => () => { morph.want = shape; about.textContent = text; };
  for (const on of ["pointerenter", "focus"]) link.addEventListener(on, point(Math.max(0, GLYPHS.indexOf(glyph)), line));
  for (const off of ["pointerleave", "blur"]) link.addEventListener(off, point(0, welcome));
});

const hand = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
for (const type of ["pointermove", "pointerdown"]) addEventListener(type, (e) => {
  Object.assign(goal, { x: (2 * e.clientX) / innerWidth - 1, y: 1 - (2 * e.clientY) / innerHeight });
});

const view = lines(canvas, field);
if (view) loop((dt, time) => {
  const ease = 1 - Math.exp(-dt * 6);
  hand.x += (goal.x - hand.x) * ease;
  hand.y += (goal.y - hand.y) * ease;

  if (morph.mix >= 1 && morph.want !== morph.to) Object.assign(morph, { from: morph.to, to: morph.want, mix: 0 });
  morph.mix = calm() ? 1 : Math.min(1, morph.mix + dt * (morph.want === morph.to ? 1.1 : 4));

  view.draw({
    uTime: calm() ? 3 : time, uHand: [hand.x, hand.y], uFrom: morph.from, uTo: morph.to, uMix: morph.mix * morph.mix * (3 - 2 * morph.mix),
  }, door(dt), dt);
});

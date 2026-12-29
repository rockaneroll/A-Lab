import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines } from "../../src/lines.js";
import { loop } from "../../src/loop.js";

const canvas = document.querySelector("canvas");
const hand = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
canvas.addEventListener("pointermove", (e) => {
  const short = Math.min(innerWidth, innerHeight);
  Object.assign(goal, { x: (2 * e.clientX - innerWidth) / short, y: (innerHeight - 2 * e.clientY) / short });
});

// Replace field() with your own form. It answers, for every point p (-1 to 1
// over the short side, y up): how far do the lines move sideways here, and how
// heavy are they, from 0 to 1?
const view = lines(canvas, `
uniform vec2 uHand;
vec2 field(vec2 p) {
  float near = max(0.4 - length(p - uHand), 0.0);
  return vec2(-1.3 * near, smoothstep(0.0, 0.1, near));
}`);

// dt is seconds since the last frame.
if (view) loop((dt) => {
  const ease = 1 - Math.exp(-dt * 6);
  hand.x += (goal.x - hand.x) * ease;
  hand.y += (goal.y - hand.y) * ease;
  view.draw({ uHand: [hand.x, hand.y] }, door(dt), dt);
});

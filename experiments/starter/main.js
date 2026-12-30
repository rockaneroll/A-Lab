import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines } from "../../src/lines.js";
import { listen } from "../../src/listen.js";
import { loop } from "../../src/loop.js";
import { player } from "../waveless/player.js";

const canvas = document.querySelector("canvas"), readout = document.querySelector("output");
const hand = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
canvas.addEventListener("pointermove", (e) => {
  const { clientWidth: width, clientHeight: height } = canvas, short = Math.min(width, height);
  Object.assign(goal, { x: (2 * e.offsetX - width) / short, y: (height - 2 * e.offsetY) / short });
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

// The music goes on from page to page. music.levels() answers what is struck at this moment, should your lines follow it.
const music = player(), { begin, show } = listen(music);
begin();

// dt is seconds since the last frame.
loop((dt) => {
  show();
  if (!view) return;
  const ease = 1 - Math.exp(-dt * 6);
  hand.x += (goal.x - hand.x) * ease;
  hand.y += (goal.y - hand.y) * ease;
  const open = door(dt);
  view.draw({ uHand: [hand.x, hand.y] }, open, dt);
  readout.textContent = `${Math.round(52 * open)}%`; // what the piece measures, of the height of the window
});

import "../../src/names.js";
import { door } from "../../src/door.js";
import { FULL, page, shade, THIN } from "../../src/lines.js";
import { calm, loop } from "../../src/loop.js";
import { comb, disc, displace, drag, refine, strand, toSvg } from "./ink.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const { pitch, ground, faint, ink } = page();
const RINGS = 260; // discs kept; the oldest go first

let strands = [], rings = [], moves = [];
let dirty = true;
const everything = () => [...strands, ...rings];

/** The sheet at rest: straight lines, in bands of light and heavy as `open` goes from 0 to 1. */
function hang(open) {
  const reach = Math.ceil((0.75 * innerWidth) / pitch), spill = 0.3 * innerHeight;
  strands = [];
  for (let k = -reach; k <= reach; k++) {
    const weight = open * (0.5 + 0.5 * Math.sin((k * pitch * 9) / Math.min(innerWidth, innerHeight)));
    const width = pitch * (THIN + (FULL - THIN) * weight);
    strands.push({ color: shade(faint, ink, weight), points: strand(innerWidth / 2 + k * pitch, width, -spill, innerHeight + spill) });
  }
  dirty = true;
}

function smooth() {
  for (const line of everything()) line.points = refine(line.points, 9);
  dirty = true;
}

/** Feeds a drop ring by ring, outermost first, so that every ring ends up half a gap wide. */
function drop(x, y, count) {
  for (let i = 2 * count; i >= 0; i--) moves.push(() => {
    const r = (Math.sqrt(2 * i + 1) * pitch) / 2;
    for (const { points } of everything()) displace(points, x, y, r);
    rings.push({ color: i % 2 ? ground : ink, points: disc(x, y, r, 48) });
    if (rings.length > RINGS) rings.shift();
  });
}

function pull(gap, distance, sideways, steps = 36) {
  if (calm()) steps = 1;
  for (let i = 0; i < steps; i++) moves.push(() => {
    for (const { points } of everything()) comb(points, gap, distance / steps, sideways);
  });
}

// Sunflower spacing keeps drops made from the keyboard evenly spread.
let placed = 0;
function scatterDrop(count) {
  const a = placed * 2.39996 + 1, d = Math.sqrt((placed % 24) + 0.4) * Math.min(innerWidth, innerHeight) * 0.1;
  placed++;
  drop(innerWidth / 2 + Math.cos(a) * d * 1.3, innerHeight / 2 + Math.sin(a) * d, count);
}

// The page opens by combing itself: sideways, down, and sideways again.
function start() {
  const short = Math.min(innerWidth, innerHeight);
  pull(innerHeight / 1.6, 0.17 * short, true, 60);
  pull(innerWidth / Math.max(1.4, innerWidth / 520), 0.2 * short, false, 60);
  pull(innerHeight / 3.4, 0.06 * short, true, 40);
  scatterDrop(5);
}

// Hold still to feed rings; move to draw through what is there.
const hand = { down: false, moved: false, x: 0, y: 0, fed: 0 };
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  Object.assign(hand, { down: true, moved: false, x: e.clientX, y: e.clientY, fed: 0 });
});
canvas.addEventListener("pointermove", (e) => {
  if (!hand.down) return;
  const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
  if (!hand.moved && Math.hypot(dx, dy) < 6) return;
  hand.moved = true;
  // A fast stroke is cut into short ones, so that lines give way instead of crossing.
  const parts = Math.min(24, Math.ceil(Math.hypot(dx, dy) / (2 * pitch)));
  for (let i = 0; i < parts; i++) {
    for (const { points } of everything()) drag(points, hand.x + (dx * i) / parts, hand.y + (dy * i) / parts, dx / parts, dy / parts, 5 * pitch);
  }
  hand.x = e.clientX;
  hand.y = e.clientY;
  smooth();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => {
  if (hand.down && !hand.moved && hand.fed === 0 && type === "pointerup") drop(hand.x, hand.y, 4);
  hand.down = false;
});

let sideways = false;
document.querySelector("#drop").addEventListener("click", () => scatterDrop(5));
document.querySelector("#comb").addEventListener("click", () => { pull(Math.max(5 * pitch, innerWidth / 18), 90, sideways); sideways = !sideways; });
document.querySelector("#clear").addEventListener("click", () => { rings = []; moves = []; placed = 0; hang(1); });
document.querySelector("#save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toSvg(everything(), innerWidth, innerHeight, ground)], { type: "image/svg+xml" }));
  Object.assign(document.createElement("a"), { href: url, download: "marble.svg" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

let was = [innerWidth, innerHeight];
function resize() {
  // The sheet stretches with the window, so turning a phone leaves no bare water.
  const stretch = [innerWidth / was[0], innerHeight / was[1]];
  for (const { points } of everything()) for (let i = 0; i < points.length; i++) points[i] *= stretch[i % 2];
  was = [innerWidth, innerHeight];
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  dirty = true;
}
addEventListener("resize", resize);

let open = 0, held = 0, due = 0;
resize();
loop((dt) => {
  if (open < 1) {
    open = Math.min(1, 2.5 * door(dt));
    hang(open);
    if (open === 1) start();
  }
  held = hand.down && !hand.moved ? held + dt : 0;
  if (held > 0.3 + hand.fed * 0.28) { drop(hand.x, hand.y, 0); hand.fed++; }
  // Sixty moves a second, whatever the screen's rate.
  due = Math.min(4, due + dt * 60);
  let moved = false;
  for (; due >= 1; due--) { const move = moves.shift(); if (move) { move(); moved = true; } }
  if (moved) smooth();
  if (!dirty) return;
  dirty = false;
  const ratio = canvas.width / innerWidth;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = ground;
  context.fillRect(0, 0, innerWidth, innerHeight);
  for (const { color, points } of everything()) {
    context.beginPath();
    for (let i = 0; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
});

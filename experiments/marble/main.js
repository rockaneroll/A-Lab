import "../../src/names.js";
import { door } from "../../src/door.js";
import { FULL, page, shade, THIN } from "../../src/lines.js";
import { listen } from "../../src/listen.js";
import { calm, loop } from "../../src/loop.js";
import { fours, staff } from "../../src/staff.js";
import { player } from "../waveless/player.js";
import { comb, cover, disc, displace, drag, refine, strand, toSvg } from "./ink.js";

const [canvas, record, across] = document.querySelectorAll("canvas");
const context = canvas.getContext("2d");
const { pitch, ground, faint, ink } = page(canvas);
const RINGS = 260; // discs kept; the oldest go first

let width = canvas.clientWidth, height = canvas.clientHeight;
let strands = [], rings = [], moves = [];
let dirty = true;
const everything = () => [...strands, ...rings];

/** The sheet at rest: straight lines, in bands of light and heavy as `open` goes from 0 to 1. */
function hang(open) {
  const reach = Math.ceil((0.75 * width) / pitch), spill = 0.3 * height;
  strands = [];
  for (let k = -reach; k <= reach; k++) {
    const weight = open * (0.5 + 0.5 * Math.sin((k * pitch * 9) / Math.min(width, height)));
    const thick = pitch * (THIN + (FULL - THIN) * weight);
    strands.push({ weight, color: shade(faint, ink, weight), points: strand(width / 2 + k * pitch, thick, -spill, height + spill) });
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
    rings.push({ weight: 1 - (i % 2), color: i % 2 ? ground : ink, points: disc(x, y, r, 48) });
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
  const a = placed * 2.39996 + 1, d = Math.sqrt((placed % 24) + 0.4) * Math.min(width, height) * 0.1;
  placed++;
  const y = height / 2 + Math.sin(a) * d;
  drop(width / 2 + Math.cos(a) * d * 1.3, y, count);
  note("drop", 1 - y / height);
}

// The page opens by combing itself: sideways, down, and sideways again.
function start() {
  const short = Math.min(width, height);
  pull(height / 1.6, 0.17 * short, true, 60);
  pull(width / Math.max(1.4, width / 520), 0.2 * short, false, 60);
  pull(height / 3.4, 0.06 * short, true, 40);
  for (const rise of [0.15, 0.85, 0.15]) note("comb", rise);
  scatterDrop(5);
}

// The record: a drop is a round note as high as it fell, a pull of the comb a cross, high when it goes down
// the sheet and low when it goes across, and a stroke of the hand a square where it began.
const NOTES = 28, marks = { drop: "beamed", comb: "struck", stroke: "chant" };
const [readout, kinds] = [document.querySelector("output"), document.querySelector("#kinds")];
const [writeRecord, writeAcross] = [staff(record, NOTES), staff(across, NOTES)];
let done = [], lying = [];
const note = (kind, rise) => done.push({ kind, rise });
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function engrave() {
  const shown = done.slice(1 - NOTES), groups = []; // the last column is left for the flag of the last note
  shown.forEach((act, i) => {
    const last = groups.at(-1);
    if (last?.way === marks[act.kind] && last.notes.length < 4) last.notes.push(act);
    else groups.push({ from: i, way: marks[act.kind], notes: [act] });
  });
  writeRecord(groups);
  writeAcross(fours(lying.map((rise) => ({ rise }))));
  const said = Object.keys(marks).map((kind) => [done.filter((act) => act.kind === kind).length, kind]).filter(([n]) => n).map(([n, kind]) => many(n, kind)).join(", ");
  if (kinds.textContent === (said || "Straight lines")) return;
  readout.textContent = many(done.length, "move");
  kinds.textContent = said || "Straight lines";
}

// Hold still to feed rings; move to draw through what is there.
const hand = { down: false, moved: false, x: 0, y: 0, fed: 0 };
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  Object.assign(hand, { down: true, moved: false, x: e.offsetX, y: e.offsetY, fed: 0 });
});
canvas.addEventListener("pointermove", (e) => {
  if (!hand.down) return;
  const dx = e.offsetX - hand.x, dy = e.offsetY - hand.y;
  if (!hand.moved && Math.hypot(dx, dy) < 6) return;
  if (!hand.moved) note("stroke", 1 - hand.y / height);
  hand.moved = true;
  // A fast stroke is cut into short ones, so that lines give way instead of crossing.
  const parts = Math.min(24, Math.ceil(Math.hypot(dx, dy) / (2 * pitch)));
  for (let i = 0; i < parts; i++) {
    for (const { points } of everything()) drag(points, hand.x + (dx * i) / parts, hand.y + (dy * i) / parts, dx / parts, dy / parts, 5 * pitch);
  }
  hand.x = e.offsetX;
  hand.y = e.offsetY;
  smooth();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => {
  if (hand.down && !hand.moved && hand.fed === 0 && type === "pointerup") { drop(hand.x, hand.y, 4); note("drop", 1 - hand.y / height); }
  hand.down = false;
});

let sideways = false;
document.querySelector("#drop").addEventListener("click", () => scatterDrop(5));
document.querySelector("#comb").addEventListener("click", () => { pull(Math.max(5 * pitch, width / 18), 90, sideways); note("comb", sideways ? 0.15 : 0.85); sideways = !sideways; });
document.querySelector("#clear").addEventListener("click", () => { rings = []; moves = []; placed = 0; done = []; hang(1); });
document.querySelector("#save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toSvg(everything(), width, height, ground)], { type: "image/svg+xml" }));
  Object.assign(document.createElement("a"), { href: url, download: "marble.svg" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function resize() {
  const was = [width, height];
  [width, height] = [canvas.clientWidth, canvas.clientHeight];
  // The sheet stretches with the window, so turning a phone leaves no bare water.
  const stretch = [width / was[0], height / was[1]];
  for (const { points } of everything()) for (let i = 0; i < points.length; i++) points[i] *= stretch[i % 2];
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  dirty = true;
}
new ResizeObserver(resize).observe(canvas);

const music = player();
music.mix = "dub";
const { play, show } = listen(music);

let open = 0, held = 0, due = 0;
resize();
play();
loop((dt) => {
  if (open < 1) {
    open = Math.min(1, 2.5 * door(dt));
    hang(open);
    if (open === 1) start();
  }
  held = hand.down && !hand.moved ? held + dt : 0;
  if (held > 0.3 + hand.fed * 0.28) { drop(hand.x, hand.y, 0); if (!hand.fed++) note("drop", 1 - hand.y / height); }
  // Sixty moves a second, whatever the screen's rate. While the band plays, every kick pulls and then lets go.
  due = Math.min(4, due + dt * 60 * (music.playing && !calm() ? 0.5 + 2.5 * music.levels().kick : 1));
  let moved = false;
  for (; due >= 1; due--) { const move = moves.shift(); if (move) { move(); moved = true; } }
  if (moved) smooth();
  if (dirty) {
    const sums = new Float64Array(NOTES);
    for (const { weight, points } of everything()) if (weight) cover(points, sums, width, height, weight);
    lying = Array.from(sums, (sum) => Math.min(1, sum / FULL));
  }
  engrave();
  show();
  if (!dirty) return;
  dirty = false;
  const ratio = canvas.width / width;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);
  for (const { color, points } of everything()) {
    context.beginPath();
    for (let i = 0; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
});

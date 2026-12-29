import { calm, loop } from "../../src/loop.js";
import { comb, disc, displace, drag, refine, toSvg } from "./ink.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const WATER = "#c9dbd3";
const INKS = ["#14213d", "#e8efe9", "#c8371f", "#14213d", "#6f9a8d", "#e8efe9"];
const MOST = 72;

let sheet = [];
let inks = 0;
let strokes = [];
let dirty = true;

function drop(x, y, r) {
  for (const { points } of sheet) displace(points, x, y, r);
  sheet.push({ color: INKS[inks++ % INKS.length], points: disc(x, y, r) });
  if (sheet.length > MOST) sheet.shift();
  dirty = true;
}

function smooth() {
  for (const blot of sheet) blot.points = refine(blot.points, 7);
  dirty = true;
}

// Sunflower spacing keeps drops made from the keyboard evenly spread.
let placed = 0;
function scatterDrop(r) {
  const a = placed * 2.39996, d = Math.sqrt(placed % 24) * Math.min(innerWidth, innerHeight) * 0.085;
  placed++;
  drop(innerWidth / 2 + Math.cos(a) * d * 1.3, innerHeight / 2 + Math.sin(a) * d, r);
}

function pullComb() {
  const steps = calm() ? 1 : 36;
  const gap = Math.max(34, innerWidth / 22);
  for (let i = 0; i < steps; i++) strokes.push({ gap, pull: 120 / steps });
}

// Open on a sheet that is already marbled: rings within rings, then two combs.
function start() {
  const centres = 11, rings = 6;
  const r = Math.sqrt((1.15 * innerWidth * innerHeight) / (centres * rings * Math.PI));
  for (let i = 0; i < centres * rings; i++) {
    const a = (i % centres) * 2.39996, d = Math.sqrt((i % centres) / centres) * 0.46;
    drop(innerWidth * (0.5 + d * Math.cos(a)), innerHeight * (0.5 + d * Math.sin(a)), r);
  }
  smooth();
  const unit = Math.min(innerWidth, innerHeight);
  for (const [gap, pull] of [[innerWidth / 7, unit / 70], [Math.max(30, innerWidth / 26), unit / 130]]) {
    for (let i = 0; i < 8; i++) { for (const { points } of sheet) comb(points, gap, pull); smooth(); }
  }
}

// Hold still to feed rings of ink; move to draw through what is there.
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
  for (const { points } of sheet) drag(points, hand.x, hand.y, dx, dy, 26);
  hand.x = e.clientX;
  hand.y = e.clientY;
  smooth();
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => {
  if (hand.down && !hand.moved && hand.fed === 0 && type === "pointerup") drop(hand.x, hand.y, 34);
  hand.down = false;
});

document.querySelector("#drop").addEventListener("click", () => scatterDrop(40));
document.querySelector("#comb").addEventListener("click", pullComb);
document.querySelector("#clear").addEventListener("click", () => { sheet = []; strokes = []; placed = 0; dirty = true; });
document.querySelector("#save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toSvg(sheet, innerWidth, innerHeight, WATER)], { type: "image/svg+xml" }));
  Object.assign(document.createElement("a"), { href: url, download: "marble.svg" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

let was = [innerWidth, innerHeight];
function resize() {
  // The sheet stretches with the window, so turning a phone leaves no bare water.
  const stretch = [innerWidth / was[0], innerHeight / was[1]];
  for (const { points } of sheet) for (let i = 0; i < points.length; i++) points[i] *= stretch[i % 2];
  was = [innerWidth, innerHeight];
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  dirty = true;
}
addEventListener("resize", resize);

let held = 0;
loop((dt) => {
  held = hand.down && !hand.moved ? held + dt : 0;
  if (held > 0.3 + hand.fed * 0.28) { drop(hand.x, hand.y, 30); hand.fed++; }
  const stroke = strokes.shift();
  if (stroke) { for (const { points } of sheet) comb(points, stroke.gap, stroke.pull); smooth(); }
  if (!dirty) return;
  dirty = false;
  const ratio = canvas.width / innerWidth;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = WATER;
  context.fillRect(0, 0, innerWidth, innerHeight);
  for (const { color, points } of sheet) {
    context.beginPath();
    for (let i = 0; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
});
resize();
start();

import { calm, loop } from "../../src/loop.js";
import { placed, polygon, spectrum, trace } from "./optics.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const bands = spectrum(44);
const BEAM = 8; // width of the beam at the lamp

const glasses = [
  { name: "Triangle", turn: 0.2, size: 0.25, sides: 3 },
  { name: "Lens", turn: 0, size: 0.115 },
  { name: "Block", turn: 0.5, size: 0.15, sides: 4 },
];
const lamp = { angle: 0 };
let dirty = true;

function arrange() {
  const unit = Math.min(innerWidth, innerHeight);
  const wide = innerWidth > innerHeight;
  const spots = wide ? [[0.34, 0.36], [0.62, 0.7], [0.8, 0.4]] : [[0.36, 0.3], [0.74, 0.44], [0.32, 0.68]];
  glasses.forEach((glass, i) => {
    Object.assign(glass, { x: spots[i][0] * innerWidth, y: spots[i][1] * innerHeight });
    if (glass.sides) glass.corners = polygon(glass.sides, glass.size * unit);
    else glass.r = glass.size * unit;
  });
  // Level with a spot on the triangle from which the colours leave well apart.
  Object.assign(lamp, { x: 0, y: glasses[0].y - unit * 0.04, angle: 0 });
}

// One colour of light: the area between the beam's two edges. Where the edges
// part ways at a corner, split the beam and try again.
function pour(rgb, nm, a, b, first, last, depth) {
  if (first.route === last.route) {
    context.fillStyle = `rgb(${rgb.map((c) => Math.round(c * 255 * 7)).join()})`;
    for (let i = 1; i < first.path.length; i++) {
      context.beginPath();
      for (const [x, y] of [first.path[i - 1], first.path[i], last.path[i], last.path[i - 1]]) context.lineTo(x, y);
      context.fill();
    }
    return;
  }
  if (depth === 0) return;
  const middle = (a + b) / 2;
  const half = shine(middle, nm);
  pour(rgb, nm, a, middle, first, half, depth - 1);
  pour(rgb, nm, middle, b, half, last, depth - 1);
}

function shine(offset, nm) {
  const dx = Math.cos(lamp.angle), dy = Math.sin(lamp.angle);
  return trace(lamp.x - dy * offset - dx * 40, lamp.y + dx * offset - dy * 40, dx, dy, nm, glasses);
}

function outline(glass) {
  context.beginPath();
  if (glass.r) context.arc(glass.x, glass.y, glass.r, 0, Math.PI * 2);
  else for (const [x, y] of placed(glass)) context.lineTo(x, y);
  context.closePath();
}

function paint() {
  const ratio = canvas.width / innerWidth;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.globalCompositeOperation = "source-over";
  context.fillStyle = getComputedStyle(document.body).backgroundColor;
  context.fillRect(0, 0, innerWidth, innerHeight);
  for (const glass of glasses) {
    outline(glass);
    context.fillStyle = "rgb(255 255 255 / 0.055)";
    context.fill();
  }
  context.globalCompositeOperation = "lighter";
  for (const { nm, rgb } of bands) pour(rgb, nm, -BEAM / 2, BEAM / 2, shine(-BEAM / 2, nm), shine(BEAM / 2, nm), 7);
  for (const glass of glasses) {
    outline(glass);
    context.lineWidth = 1.5;
    context.strokeStyle = "rgb(255 255 255 / 0.5)";
    context.stroke();
  }
}

// Every glass has a real button on it, so it can be reached and turned by keyboard.
const table = document.querySelector("#table");
for (const glass of glasses) {
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "handle";
  handle.setAttribute("aria-label", `${glass.name}: arrow keys move${glass.sides ? ", comma and full stop turn" : ""}`);
  glass.handle = handle;
  handle.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    const turn = { ",": -0.05, ".": 0.05 }[e.key];
    if (!move && !turn) return;
    e.preventDefault();
    if (move) { glass.x += move[0]; glass.y += move[1]; }
    if (turn) glass.turn += turn;
    dirty = true;
  });
  table.append(handle);
  let grip = null;
  handle.addEventListener("pointerdown", (e) => { handle.setPointerCapture(e.pointerId); grip = Math.atan2(e.clientY - glass.y, e.clientX - glass.x) - glass.turn; });
  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    if (glass.r) Object.assign(glass, { x: e.clientX, y: e.clientY });
    else glass.turn = Math.atan2(e.clientY - glass.y, e.clientX - glass.x) - grip;
    dirty = true;
  });
}

function under(x, y) {
  return glasses.findLast((glass) => {
    if (glass.r) return Math.hypot(x - glass.x, y - glass.y) < glass.r;
    outline(glass);
    return context.isPointInPath(x * (canvas.width / innerWidth), y * (canvas.width / innerWidth));
  });
}

let held = null;
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  const glass = under(e.clientX, e.clientY);
  held = glass ? { glass, x: e.clientX - glass.x, y: e.clientY - glass.y } : { aim: true };
  if (held.aim) aim(e);
});
canvas.addEventListener("pointermove", (e) => {
  if (!held) { canvas.style.cursor = under(e.clientX, e.clientY) ? "grab" : "crosshair"; return; }
  if (held.aim) aim(e);
  else Object.assign(held.glass, { x: e.clientX - held.x, y: e.clientY - held.y });
  dirty = true;
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { held = null; });

function aim(e) {
  lamp.angle = Math.atan2(e.clientY - lamp.y, Math.max(20, e.clientX - lamp.x));
  touched = true;
  dirty = true;
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  arrange();
  dirty = true;
}
addEventListener("resize", resize);
document.querySelector("#reset").addEventListener("click", () => { glasses[0].turn = 0.2; glasses[2].turn = 0.5; resize(); });

let touched = calm();
addEventListener("pointerdown", () => { touched = true; });
addEventListener("keydown", (e) => {
  touched = true;
  const turn = { ArrowUp: -0.02, ArrowDown: 0.02 }[e.key];
  if (!turn || e.target !== document.body) return;
  lamp.angle = Math.min(1.5, Math.max(-1.5, lamp.angle + turn));
  dirty = true;
});
resize();
loop((dt, time) => {
  // Until someone takes over, the beam sways a little to show it is live.
  if (!touched) { lamp.angle = 0.035 * Math.sin(time * 0.6); dirty = true; }
  if (!dirty) return;
  dirty = false;
  for (const glass of glasses) {
    const reach = glass.r ? 0 : glass.corners[0][1];
    glass.handle.style.translate = `${glass.x - Math.sin(glass.turn) * reach}px ${glass.y + Math.cos(glass.turn) * reach}px`;
  }
  paint();
});

import "../../src/names.js";
import { door } from "../../src/door.js";
import { page, shade, THIN } from "../../src/lines.js";
import { calm, loop } from "../../src/loop.js";
import { index, placed, trace } from "./optics.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const { pitch, ground, faint, ink } = page();

// The page's lines are the light. In glass each one parts into three.
const colours = [
  { nm: 420, tone: shade(faint, ink, 0.45) },
  { nm: 530, tone: shade(faint, ink, 0.75) },
  { nm: 680, tone: ink },
];
const glasses = [
  { name: "Triangle", rest: 0, shape: [[0, 0.17], [-0.4, -0.09], [0.4, -0.09]] },
  { name: "Lens", rest: 0, size: 0.2 },
  { name: "Block", rest: 0, shape: [[0.285, -0.02], [-0.24, 0.174], [-0.27, 0.02], [0.27, -0.18]] },
]; // sizes in short sides of the page
const light = { angle: 0 }; // 0 falls straight down
let dirty = true;

function arrange() {
  const unit = Math.min(innerWidth, innerHeight);
  const spots = innerWidth > innerHeight ? [[0.36, 0.3], [0.77, 0.54], [0.77, 0.19]] : [[0.5, 0.4], [0.5, 0.7], [0.68, 0.17]];
  glasses.forEach((glass, i) => {
    Object.assign(glass, { x: spots[i][0] * innerWidth, y: spots[i][1] * innerHeight, turn: glass.rest });
    if (glass.shape) glass.corners = glass.shape.map(([u, v]) => [u * unit, v * unit]);
    else glass.r = glass.size * unit;
  });
  light.angle = 0;
}

function outline(glass) {
  context.beginPath();
  if (glass.r) context.arc(glass.x, glass.y, glass.r, 0, Math.PI * 2);
  else for (const [x, y] of placed(glass)) context.lineTo(x, y);
  context.closePath();
}

/** Draws every line of light. `open` turns the glass from air (0) to glass (1). */
function paint(open) {
  const ratio = canvas.width / innerWidth, dx = Math.sin(light.angle), dy = Math.cos(light.angle);
  const reach = Math.hypot(innerWidth, innerHeight), count = Math.ceil((0.5 * reach) / pitch);
  const bare = new Path2D(), stray = new Path2D(), inside = colours.map(() => new Path2D()), outside = colours.map(() => new Path2D());
  const stroke = (path, [ax, ay], [bx, by]) => { path.moveTo(ax, ay); path.lineTo(bx, by); };
  for (let k = -count; k <= count; k++) {
    const x = innerWidth / 2 + k * pitch * dy - dx * reach, y = innerHeight / 2 - k * pitch * dx - dy * reach;
    colours.forEach(({ nm }, c) => {
      const ray = trace(x, y, dx, dy, 1 + (index(nm) - 1) * open, glasses);
      if (c === 0) stroke(bare, ray.path[0], ray.path[1]);
      for (let i = 1; i < ray.inside.length; i++) stroke(i >= ray.lost ? stray : (ray.inside[i] ? inside : outside)[c], ray.path[i], ray.path[i + 1]);
    });
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = ground;
  context.fillRect(0, 0, innerWidth, innerHeight);
  const lay = (path, tone, width) => { context.strokeStyle = tone; context.lineWidth = width * pitch; context.stroke(path); };
  lay(bare, faint, THIN);
  if (open === 0) return lay(outside[0], faint, THIN);
  lay(stray, colours[0].tone, THIN);
  colours.forEach(({ tone }, c) => lay(outside[c], tone, THIN + 0.03 * open));
  colours.forEach(({ tone }, c) => lay(inside[c], tone, THIN + 0.17 * open));
}

// Every glass has a real button on it, so it can be reached and turned by keyboard.
const table = document.querySelector("#table");
for (const glass of glasses) {
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "handle";
  handle.setAttribute("aria-label", `${glass.name}: arrow keys move${glass.shape ? ", comma and full stop turn" : ""}`);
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

const tilt = (by) => { light.angle = Math.min(1.1, Math.max(-1.1, light.angle + by)); dirty = true; };
let held = null;
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  const glass = under(e.clientX, e.clientY);
  held = { glass, x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (!held) { canvas.style.cursor = under(e.clientX, e.clientY) ? "grab" : "ew-resize"; return; }
  const dx = e.clientX - held.x, dy = e.clientY - held.y;
  Object.assign(held, { x: e.clientX, y: e.clientY });
  if (held.glass) { held.glass.x += dx; held.glass.y += dy; dirty = true; }
  else tilt((-1.6 * dx) / Math.max(innerWidth, 600));
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { held = null; });

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  arrange();
  dirty = true;
}
addEventListener("resize", resize);
document.querySelector("#reset").addEventListener("click", resize);

let touched = calm();
addEventListener("pointerdown", () => { touched = true; });
addEventListener("keydown", (e) => {
  touched = true;
  const by = { ArrowLeft: 0.02, ArrowRight: -0.02 }[e.key];
  if (by && e.target === document.body) tilt(by);
});
resize();
let was = -1;
loop((dt, time) => {
  const open = door(dt);
  // Until someone takes over, the light sways a little to show it is live.
  if (!touched) { light.angle = 0.06 * open * Math.sin(time * 0.5); dirty = true; }
  if (!dirty && open === was) return;
  dirty = false;
  was = open;
  for (const glass of glasses) {
    const [x, y] = glass.r ? [glass.x, glass.y] : placed(glass)[0];
    glass.handle.style.translate = `${x}px ${y}px`;
  }
  paint(open);
});

import "../../src/names.js";
import { door } from "../../src/door.js";
import { ear } from "../../src/home/ear.js";
import { page, shade, THIN } from "../../src/lines.js";
import { listen } from "../../src/listen.js";
import { calm, loop } from "../../src/loop.js";
import { fours, staff } from "../../src/staff.js";
import { player } from "../waveless/player.js";
import { band, index, landed, placed, trace } from "./optics.js";

const [canvas, scale, floor] = document.querySelectorAll("canvas");
const context = canvas.getContext("2d");
const { pitch, ground, faint, ink } = page(canvas);
let width = canvas.clientWidth, height = canvas.clientHeight;
const spot = (e) => { const { left, top } = canvas.getBoundingClientRect(); return { x: e.clientX - left, y: e.clientY - top }; };

// The page's lines are the light. In glass each one parts into three.
const colours = [
  { nm: 420, weight: 0.45 },
  { nm: 530, weight: 0.75 },
  { nm: 680, weight: 1 },
];
const glasses = [
  { name: "Triangle", rest: 0, shape: [[0, 0.17], [-0.4, -0.09], [0.4, -0.09]] },
  { name: "Lens", rest: 0, size: 0.2 },
  { name: "Block", rest: 0, shape: [[0.285, -0.02], [-0.24, 0.174], [-0.27, 0.02], [0.27, -0.18]] },
]; // sizes in short sides of the window
const light = { angle: 0 }; // 0 falls straight down
const MOST = Math.PI / 3; // and this far to either side
const KNOCK = 0.05; // how far the hardest snare throws it
let dirty = true;

function arrange() {
  const unit = Math.min(width, height);
  const spots = width > height ? [[0.36, 0.3], [0.77, 0.54], [0.77, 0.19]] : [[0.5, 0.4], [0.5, 0.7], [0.68, 0.17]];
  glasses.forEach((glass, i) => {
    if (glass.shape) glass.corners = glass.shape.map(([u, v]) => [u * unit, v * unit]);
    else glass.r = glass.size * unit;
    const reach = glass.corners ? glass.corners[0][0] : 0; // its dot has to stay in the window
    Object.assign(glass, { x: Math.min(spots[i][0] * width, width - reach - 28), y: spots[i][1] * height, turn: glass.rest });
  });
  light.angle = 0;
}

function outline(glass) {
  context.beginPath();
  if (glass.r) context.arc(glass.x, glass.y, glass.r, 0, Math.PI * 2);
  else for (const [x, y] of placed(glass)) context.lineTo(x, y);
  context.closePath();
}

// The scale: a note for every five degrees, high where the light stands high, and lit where it stands now.
const STOPS = 25, NOTES = 28;
const [readout, from, angle] = ["output", "#from", "#angle"].map((name) => document.querySelector(name));
const [writeScale, writeFloor] = [staff(scale, STOPS), staff(floor, NOTES)];
let ends = [];
function engrave() {
  const degrees = (light.angle * 180) / Math.PI, at = (1 - light.angle / MOST) * (STOPS - 1) / 2;
  const arc = Array.from({ length: STOPS }, (_, i) => ({ rise: 2 * Math.cos((2 * i / (STOPS - 1) - 1) * MOST) - 1, lit: Math.max(0, 1 - Math.abs(i - at)) }));
  const groups = fours(arc.slice(0, 24), (k) => ({ tone: Math.min(k, 5) === Math.min(5, Math.round(at) >> 2) ? 1 : 0.55 }));
  groups[5].notes.push(arc[24]);
  writeScale(groups, at);
  writeFloor(fours(landed(ends, NOTES, width, (3 * width * Math.cos(light.angle)) / (NOTES * pitch)).map((rise) => ({ rise }))));
  const says = `${Math.abs(degrees).toFixed(1)}°`, side = Math.abs(slant) > 0.1 ? (slant > 0 ? ", the high notes" : ", the low notes") : "";
  const where = says === "0.0°" ? "Light from straight above" : `Light from the ${degrees > 0 ? "left" : "right"}${side}`;
  if (readout.textContent === says && from.textContent === where) return;
  [readout.textContent, from.textContent] = [says, where];
  angle.value = -degrees;
  angle.setAttribute("aria-valuetext", `${says}, ${where.toLowerCase()}`);
}

/** Draws every line of light, falling at `slant`. `open` turns the glass from air (0) to glass (1): in air the light is the straight lines of the page. */
function paint(open, slant) {
  const ratio = canvas.width / width, dx = Math.sin(slant * open), dy = Math.cos(slant * open);
  const reach = Math.hypot(width, height), count = Math.ceil((0.5 * reach) / pitch);
  const bare = new Path2D(), stray = new Path2D(), inside = colours.map(() => new Path2D()), outside = colours.map(() => new Path2D());
  const stroke = (path, [ax, ay], [bx, by]) => { path.moveTo(ax, ay); path.lineTo(bx, by); };
  ends = [];
  for (let k = -count; k <= count; k++) {
    const x = width / 2 + k * pitch * dy - dx * reach, y = height / 2 - k * pitch * dx - dy * reach;
    colours.forEach(({ nm }, c) => {
      const ray = trace(x, y, dx, dy, 1 + (index(nm) - 1) * open, glasses);
      const [[ax, ay], [bx, by]] = ray.path.slice(-2);
      if (by > height && ay < height && ray.lost >= ray.inside.length) ends.push(ax + ((bx - ax) * (height - ay)) / (by - ay));
      if (c === 0) stroke(bare, ray.path[0], ray.path[1]);
      for (let i = 1; i < ray.inside.length; i++) stroke(i >= ray.lost ? stray : (ray.inside[i] ? inside : outside)[c], ray.path[i], ray.path[i + 1]);
    });
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);
  const lay = (path, tone, width) => { context.strokeStyle = tone; context.lineWidth = width * pitch; context.stroke(path); };
  lay(bare, faint, THIN);
  const tones = colours.map(({ weight }) => shade(faint, ink, weight * open));
  lay(stray, tones[0], THIN);
  tones.forEach((tone, c) => lay(outside[c], tone, THIN + 0.03 * open));
  tones.forEach((tone, c) => lay(inside[c], tone, THIN + 0.17 * open));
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
  handle.addEventListener("pointerdown", (e) => { handle.setPointerCapture(e.pointerId); const { x, y } = spot(e); grip = Math.atan2(y - glass.y, x - glass.x) - glass.turn; });
  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const { x, y } = spot(e);
    if (glass.r) Object.assign(glass, { x, y });
    else glass.turn = Math.atan2(y - glass.y, x - glass.x) - grip;
    dirty = true;
  });
}

function under(x, y) {
  return glasses.findLast((glass) => {
    if (glass.r) return Math.hypot(x - glass.x, y - glass.y) < glass.r;
    outline(glass);
    return context.isPointInPath(x * (canvas.width / width), y * (canvas.width / width));
  });
}

const tilt = (by) => { light.angle = Math.min(MOST, Math.max(-MOST, light.angle + by)); dirty = true; };
angle.addEventListener("input", () => { light.angle = (-angle.value * Math.PI) / 180; dirty = true; });
let held = null;
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  const { x, y } = spot(e);
  held = { glass: under(x, y), x, y };
});
canvas.addEventListener("pointermove", (e) => {
  const { x, y } = spot(e);
  if (!held) { canvas.style.cursor = under(x, y) ? "grab" : "ew-resize"; return; }
  const dx = x - held.x, dy = y - held.y;
  Object.assign(held, { x, y });
  if (held.glass) { held.glass.x += dx; held.glass.y += dy; dirty = true; }
  else tilt((-1.6 * dx) / Math.max(width, 600));
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => { held = null; });

function resize() {
  [width, height] = [canvas.clientWidth, canvas.clientHeight];
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  arrange();
  dirty = true;
}
new ResizeObserver(resize).observe(canvas);
document.querySelector("#reset").addEventListener("click", resize);

let touched = calm();
addEventListener("pointerdown", () => { touched = true; });
addEventListener("keydown", (e) => {
  touched = true;
  const by = { ArrowLeft: 0.02, ArrowRight: -0.02 }[e.key];
  if (by && e.target === document.body) tilt(by);
});
const music = player("acid"), hear = ear(music), { begin, show } = listen(music);

resize();
begin();
let was = -1, knock = 0, slant = 0, left = false;
addEventListener("leave", () => { left = true; if (slant) music.filter(...band(slant = 0)); }); // the band goes on without this page
addEventListener("pageshow", () => { left = false; });
loop((dt, time) => {
  const open = door(dt), { struck, clap } = hear(), before = knock;
  show();
  // Every snare knocks the light aside for a moment, unless a hand is aiming it.
  knock = Math.abs(knock) < 0.001 ? 0 : knock * Math.exp(-dt / 0.14);
  if (struck.clap && !held && !angle.matches(":active") && !calm()) knock = clap * (Math.random() < 0.5 ? -KNOCK : KNOCK);
  if (knock || before) dirty = true;
  // Until someone takes over, the light sways a little to show it is live.
  if (!touched) { light.angle = 0.06 * open * Math.sin(time * 0.5); dirty = true; }
  // The same glass stands before the band: aim the light, and you hear one end of it.
  const next = touched && music.playing && !left ? (light.angle / MOST) * open : 0;
  if (next !== slant) music.filter(...band(slant = next));
  engrave();
  if (!dirty && open === was) return;
  dirty = false;
  if (open !== was) table.style.opacity = was = open;
  for (const glass of glasses) {
    const [x, y] = glass.r ? [glass.x, glass.y] : placed(glass)[0];
    glass.handle.style.translate = `${x}px ${y}px`;
  }
  paint(open, light.angle + knock);
});

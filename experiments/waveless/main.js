import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines, page } from "../../src/lines.js";
import { listen } from "../../src/listen.js";
import { calm, loop } from "../../src/loop.js";
import { staff } from "../../src/staff.js";
import { STEPS, bar } from "./bar.js";
import { player } from "./player.js";
import { TALLER, WIDE, stamps } from "./relief.js";
import { BAR, PHRASE, RAIN, ROUND, SIXTEENTH, STRIKE, count, place, round, wet, wrap } from "./score.js";
import { passages } from "./text.js";
import { CLEAR, POINTS, reach, standing, waves } from "./waves.js";

const [canvas, drums, tones] = document.querySelectorAll("canvas");
const [readout, where] = ["output", "#bar"].map((name) => document.querySelector(name));
const frame = canvas.parentElement; // it keeps its size where the canvas cannot be drawn
let width = frame.clientWidth, height = frame.clientHeight;
// The letters are laid on a page nobody sees; the lines read it and bend.
const sheet = document.createElement("canvas");
const context = sheet.getContext("2d", { alpha: false });
const buttons = [...document.querySelectorAll("[data-mix]")];

let columns = 20, cell, stamp, views, rounds = [];
const score = (n) => (rounds[n] ??= round(columns, n));
const music = player();

const LINE = 1.16; // cells from row to row on the page, at least

/** Picks the column count that lets the letters be largest, then stretches every passage to fill the window. Letters nobody needs yet wait below it. */
function layout() {
  [width, height] = [frame.clientWidth, frame.clientHeight];
  sheet.width = width;
  sheet.height = height;

  const edge = 12, high = height - 2 * edge;
  let rows;
  cell = 0;
  for (let c = 14; c <= 30; c++) {
    const each = passages.map(({ text }) => wrap(text, c).rows), size = Math.min((width - 40) / c, high / Math.max(...each) / LINE);
    if (size >= cell) [cell, columns, rows] = [size, c, each];
  }
  views = [...passages, null].map((passage, k) => {
    const pitch = passage ? Math.min(high / rows[k], 5 * cell) : LINE * cell, tall = Math.round(pitch - 0.3 * cell), out = tall / 2 + 0.3 * cell;
    return {
      tall,
      row: (r) => edge + (r + 0.5) * pitch,
      column: (c) => 20 + cell / 2 + c * cell,
      layer: () => height + out,
      sky: -out,
      floor: height + out,
      still: calm(),
    };
  });
  rounds = [];
  stamp = stamps(cell, face);
}

const face = (width, size) => `640 ${width} ${size}px Archivo, Arial, sans-serif`;

const POSTER = STRIKE + 2; // before the first play the page shows this second, with the first passage standing

/** Where the music is: the passage on the page, or none while letters rain back in. */
function moment() {
  const now = music.now() || POSTER, number = Math.floor(now / ROUND), t = now - number * ROUND;
  const k = Math.floor(Math.min(t, RAIN) / PHRASE), phrase = score(number).phrases[k];
  return { now, t, k, into: t - k * PHRASE, phrase, letters: phrase?.letters ?? score(number).next, view: views[k] };
}

const FREE = 0.8, FIRM = 1.12; // how heavy the lines are in a letter that goes with the waves, and in one that stands
const RINGS = 0.3; // seconds for which a letter stands that was only tapped

/** How firmly each letter stands, 0 to 1: because it is being played, or because a hand is on it. */
function firmness({ now, t }) {
  const sung = music.playing && !calm() ? standing(t, music.heard()) : () => 0, held = new Set(holds.values());
  return (char) => {
    const since = now - (music.called[char] ?? -Infinity);
    return Math.max(sung(char), held.has(char) || (since >= 0 && since < RINGS) ? 1 : since >= 0 ? Math.exp((RINGS - since) / 0.07) : 0);
  };
}

/**
 * Lays the letters out: red is how deep inside a letter a point is, green the weight of the lines there, and blue how
 * still they lie. A dragging hand is a filter: letters to its left pass, those to its right thin away.
 */
function lay({ into, letters, view, ...moment }) {
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "lighten";
  const firm = firmness(moment), room = Math.round(CLEAR * cell), { tall } = view;
  for (const letter of letters) {
    const { char } = letter, { x, y } = place(letter, into, view);
    if (y > height + tall / 2 || y < -tall / 2) continue;
    const stands = firm(char), past = 1 / (1 + Math.exp((hand.x - x) / cell / 0.6));
    const weight = (0.62 + (FREE - 0.62) * wet(letter, into)) * (1 - 0.45 * hand.grip * past);
    const w = WIDE * cell, h = tall + TALLER * cell;
    context.drawImage(stamp(char, tall), x - w / 2, y - h / 2, w, h);
    context.fillStyle = `rgb(0 ${(255 * (weight + (FIRM - weight) * stands)) / 2} 0)`;
    context.fillRect(x - cell / 2, y - tall / 2 - 2, cell, tall + 4);
    if (stands < 0.01) continue;
    context.globalAlpha = stands;
    context.drawImage(stamp(char, tall, room), x - cell / 2 - room, y - tall / 2 - room, cell + 2 * room, tall + 2 * room);
    context.globalAlpha = 1;
  }
}

const write = [staff(drums, STEPS), staff(tones, STEPS)], put = (element, words) => { if (element.textContent !== words) element.textContent = words; };

/** Writes the panel: the passage, the bar of it, and what the band plays in that bar. */
function engrave() {
  const { t, into, phrase } = moment(), { playing } = music, n = count(t), first = n - (n % STEPS);
  put(readout, phrase?.source ?? "Da capo");
  put(where, playing ? `${phrase ? "Meditations" : "Back to book I"}, bar ${1 + Math.floor(into / BAR + 1e-6)} of ${phrase ? PHRASE / BAR : (ROUND - RAIN) / BAR}` : "Meditations");
  const mix = playing ? music.heard() : music.mix, at = playing && !calm() ? t / SIXTEENTH - first : null, { drums, tones } = bar(n, mix, at);
  write[0](drums, at);
  write[1](tones, at);
  for (const b of buttons) if ((b.ariaPressed === "true") !== (playing && b.dataset.mix === music.mix.split(" ")[0])) b.ariaPressed = String(b.ariaPressed !== "true");
  show();
}

let flat = 0;
const { play, stop, begin, show } = listen(music, () => { if (!music.now()) flat = 1; }); // the first kick knocks the poster flat
buttons.forEach((b) => b.addEventListener("click", () => (b.ariaPressed === "true" ? stop() : play(b.dataset.mix))));

// Put a finger or a key on a letter: it sounds, and stands for as long as it is held. Drag to slide the filter, higher up
// for more bite. Arrow keys slide it too.
const hand = { held: null, x: 0, bite: 0, grip: 0 }, holds = new Map(), downs = new Map();
function grab(by, x, y) {
  Object.assign(hand, { held: by, x, bite: Math.min(1, Math.max(0, 1 - y / height)) });
  music.filter(x / width, hand.bite);
}
function release(by) {
  if (hand.held === by) { music.filter(1, 0); hand.held = null; }
  downs.delete(by);
  holds.delete(by);
}
function hold(by, char) {
  holds.set(by, char);
  music.call(char);
}

canvas.addEventListener("click", () => { if (!music.playing) play(); });

canvas.addEventListener("pointerdown", ({ pointerId: id, button, offsetX: x, offsetY: y }) => {
  if (!music.playing || button) return;
  canvas.setPointerCapture(id);
  downs.set(id, { x, y });
  const { letters, into, view } = moment();
  const near = letters.map((letter) => {
    const at = place(letter, into, view);
    return { char: letter.char, far: Math.hypot(at.x - x, ((at.y - y) * cell) / view.tall) };
  }).sort((a, b) => a.far - b.far)[0];
  if (near.far < 0.75 * cell) hold(id, near.char);
});
canvas.addEventListener("pointermove", ({ pointerId: id, offsetX: x, offsetY: y }) => {
  const from = downs.get(id);
  if (!from || (hand.held !== id && Math.hypot(x - from.x, y - from.y) <= 8)) return;
  holds.delete(id); // it is a filter now
  grab(id, x, y);
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, ({ pointerId }) => release(pointerId));

addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || !music.playing) return;
  const slide = { ArrowLeft: -0.03, ArrowRight: 0.03 }[event.key];
  if (slide) grab("arrow", Math.min(width, Math.max(0, (hand.x || width / 2) + slide * width)), height / 2);
  else if (!event.repeat && /^[a-z]$/i.test(event.key)) hold(event.code, event.key.toUpperCase());
});
addEventListener("keyup", ({ key, code }) => release(key.startsWith("Arrow") ? "arrow" : code));
// The music goes on without this page, and a key let go elsewhere is never heard of here.
for (const type of ["blur", "pagehide"]) addEventListener(type, () => [hand.held, ...downs.keys(), ...holds.keys()].forEach(release));

await document.fonts.load(face("normal", 20)).catch(() => {});
layout();
new ResizeObserver(layout).observe(frame);
const lined = lines(canvas, `
uniform sampler2D uSheet;
uniform vec4 uWave[${POINTS / 4}];
uniform float uCell, uFar;
float point(int i) { return uWave[i >> 2][i & 3]; }
vec2 field(vec2 p) {
  vec2 size = uRes / min(uRes.x, uRes.y);
  vec2 at = p / size * vec2(0.5, -0.5) + 0.5;
  float y = clamp(at.y, 0.0, 1.0) * ${POINTS - 1}.0;
  int i = min(int(y), ${POINTS - 2});
  float still = smoothstep(0.0, 1.0, texture(uSheet, at).b), wave = mix(point(i), point(i + 1), y - float(i)) * (1.0 - still);
  vec2 letter = texture(uSheet, at + vec2(0.5 * wave * uCell / size.x, 0.0)).rg;
  return vec2(wave * uCell, mix(0.2 * min(1.0, abs(wave) / uFar), 2.0 * letter.g, smoothstep(0.44, 0.56, letter.r)));
}`);
let reading;
begin();
loop((dt) => {
  hand.grip += ((hand.held === null ? 0 : 1) - hand.grip) * (1 - Math.exp(-dt / 0.08));
  const open = door(dt), now = moment(), mix = music.heard(), moves = music.playing && !calm();
  lay(now);
  flat *= Math.exp(-dt / 0.2);
  const wave = moves ? waves(now.t, mix, 1 - hand.grip * (1 - hand.x / width)) : new Float32Array(POINTS);
  lined?.draw({ uSheet: sheet, uWave: wave, uCell: (2 * cell) / Math.min(width, height), uFar: reach(mix), uSplit: open }, open * (1 - flat), dt);
  engrave();
  if (music.playing && now.phrase && now.phrase !== reading) canvas.ariaLabel = `${(reading = now.phrase).text} (Meditations, ${now.phrase.source})`;
});

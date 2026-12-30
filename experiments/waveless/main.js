import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines, page } from "../../src/lines.js";
import { calm, loop } from "../../src/loop.js";
import { staff } from "../../src/staff.js";
import { STEPS, bar } from "./bar.js";
import { BARE, BOX, GAP, SOLID, TICK, jitter } from "./jitter.js";
import { player } from "./player.js";
import { REACH, TALLER, WIDE, stamps } from "./relief.js";
import { BAR, PHRASE, RAIN, ROUND, SIXTEENTH, STRIKE, count, dice, lights, round, wet, wrap } from "./score.js";
import { passages, supply } from "./text.js";

const [canvas, drums, tones] = document.querySelectorAll("canvas");
const [readout, place, listen] = ["output", "#bar", "#listen"].map((name) => document.querySelector(name));
const frame = canvas.parentElement; // it keeps its size where the canvas cannot be drawn
let width = frame.clientWidth, height = frame.clientHeight;
// The letters are laid on a page nobody sees; the lines read it and bend.
const sheet = document.createElement("canvas");
const context = sheet.getContext("2d", { alpha: false });
const buttons = [...document.querySelectorAll("[data-mix]")];

let columns = 20, cell, stamp, views, rounds = [];
const score = (n) => (rounds[n] ??= round(columns, n));
const music = player(), shake = jitter(dice(1));

const STACK = 0.42, LINE = 1.16; // cells from layer to layer in the heap, and at least from row to row on the page

/** Picks the column count that lets the letters be largest, then stretches every passage to fill the window. */
function layout() {
  [width, height] = [frame.clientWidth, frame.clientHeight];
  sheet.width = width;
  sheet.height = height;

  const top = 12, bottom = height - 12;
  const kept = passages.map((_, k) => Object.values(supply(k + 1)).reduce((a, b) => a + b, 0));
  const heap = (k, c) => (k < passages.length - 1 ? (kept[k] / c + 2) * STACK + 1 : 0.4);
  let rows;
  cell = 0;
  for (let c = 14; c <= 30; c++) {
    const each = passages.map(({ text }) => wrap(text, c).rows);
    const size = Math.min((width - 40) / c, (bottom - top) / Math.max(...each.map((n, k) => n * LINE + heap(k, c))));
    if (size >= cell) [cell, columns, rows] = [size, c, each];
  }
  const left = 20 + cell / 2;
  views = [...passages, null].map((passage, k) => {
    const pitch = passage ? Math.min((bottom - top - heap(k, columns) * cell) / rows[k], 5 * cell) : LINE * cell;
    return {
      tall: Math.round(pitch - 0.3 * cell),
      row: (r) => top + (r + 0.5) * pitch,
      column: (c) => left + c * cell,
      layer: (l) => bottom - cell * (0.5 + l * STACK),
      sky: -cell,
      floor: height + cell,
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

// Everything the band moves is decided on the jitter's clock. In between, the picture holds still.
let ticks = 0, lit = {}, kick = 0;
function follow() {
  const n = Math.floor(music.now() / TICK), turned = shake.turned;
  if (!music.playing || calm()) {
    shake.settle();
    [lit, kick] = [{}, 0];
  } else if (n !== ticks) {
    const { t, into, letters } = moment(), levels = music.levels();
    for (let late = Math.min(n - ticks, 9); late > 0; late--) shake.tick(levels, letters, into);
    [lit, kick] = [lights(t, music.heard()), levels.kick];
  }
  ticks = n;
  if (shake.turned !== turned) trade(shake.turned);
}

/** Trades the ground's colour for the lines', or gives both back. */
function trade(on) {
  const { style } = document.documentElement;
  for (const name of ["--ground", "--faint"]) style.removeProperty(name);
  if (!on) return;
  const { ground, faint } = page(canvas);
  style.setProperty("--ground", faint);
  style.setProperty("--faint", ground);
}

// What the sheet holds: red is a letter's depth, green the weight of the lines inside it, from -1 (no lines) to 2,
// and blue the ground around it: nothing special, a third for no lines, and from two thirds up the brighter the more.
const green = (weight) => (255 * (weight + 1)) / 3;
const inside = { [BOX]: -1, [BARE]: 1.3, [GAP]: -1, [SOLID]: 2 };
const around = { [BOX]: 255, [BARE]: 85, [GAP]: 210, [SOLID]: 170 };

/**
 * Lays the letters out. The louder a letter's ink, the heavier and deeper the lines draw it,
 * and it swells when its player sounds. A dragging hand is a filter: letters to its left
 * pass, those to its right thin away.
 */
function lay() {
  const { now, k, into, phrase, letters, view } = moment(), { pitch } = page(canvas);
  // In the heap letters lie flat; on the page they stand tall.
  const low = Math.round(0.8 * STACK * cell);
  const put = ({ char, x, y, up, style, box, bar }, ink, scale) => {
    const tall = low + (view.tall - low) * up, w = WIDE * cell * scale, h = (tall + TALLER * cell) * scale;
    context.drawImage(stamp(char, up > 0 ? view.tall : low), x - w / 2, y - h / 2, w, h);
    context.fillStyle = `rgb(0 ${green(inside[style] ?? 1.3 * ink)} 0)`;
    context.fillRect(x - (cell * scale) / 2, y - (tall * scale) / 2 - 2, cell * scale, tall * scale + 4);
    if (!around[style] && !box && !bar) return;
    // Whole pixels, so that the boxes of a word join, and nothing so thin that it could fall between two lines.
    const left = Math.round(x - cell / 2), right = Math.round(x + cell / 2), rim = (up > 0 ? 0.1 : 0.04) * cell;
    const top = Math.round(y - tall / 2 - rim), bottom = Math.round(y + tall / 2 + rim), thick = (share) => Math.max(pitch, Math.round(share * cell));
    context.fillStyle = `rgb(0 0 ${around[style] ?? 0})`;
    context.fillRect(left, top, right - left, bottom - top);
    context.fillStyle = "rgb(0 0 255)";
    if (bar) context.fillRect(left, bottom - thick(bar), right - left, thick(bar));
    if (box) for (const [x, y, w, h] of [
      [left, top, right - left, thick(box)], [left, bottom - thick(box), right - left, thick(box)],
      [left, top, thick(box), bottom - top], [right - thick(box), top, thick(box), bottom - top],
    ]) context.fillRect(x, y, w, h);
  };
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "lighten";

  for (const letter of letters) {
    const at = shake.look(letter, into, view), wetness = wet(letter, into);
    const since = now - (music.called[letter.char] ?? Infinity), called = since < 0 ? 0 : Math.exp(-since / 0.3);
    const glow = Math.max(called, wetness > 0 ? (lit[letter.char] ?? 0) : 0);
    const past = (at.x - hand.x) / cell;
    const pass = 1 - hand.grip / (1 + Math.exp(-past / 0.6)), peak = hand.grip * hand.bite * Math.exp(-((past / 1.3) ** 2));
    if (!view.still) at.y -= called * cell * 0.4;
    put(at, Math.min(1, Math.max(0.2 + (0.2 + 0.6 * Math.max(wetness, glow)) * pass, peak)), 1 + 0.12 * Math.max(glow, peak));
  }

  // Every passage that lands turns the letters over: raised, sunk, raised.
  return (k + (phrase && into >= STRIKE ? 1 : 0)) % 2 ? -1 : 1;
}

const write = [staff(drums, STEPS), staff(tones, STEPS)], put = (element, words) => { if (element.textContent !== words) element.textContent = words; };

/** Writes the panel: the passage, the bar of it, and what the band plays in that bar. */
function engrave() {
  const { t, into, phrase } = moment(), { playing } = music, n = count(t), first = n - (n % STEPS);
  put(readout, phrase?.source ?? "Da capo");
  put(place, playing ? `${phrase ? "Meditations" : "Back to book I"}, bar ${1 + Math.floor(into / BAR + 1e-6)} of ${phrase ? PHRASE / BAR : (ROUND - RAIN) / BAR}` : "Meditations");
  const mix = playing ? music.heard() : music.mix, at = playing && !calm() ? t / SIXTEENTH - first : null, { drums, tones } = bar(n, mix, at);
  write[0](drums, at);
  write[1](tones, at);
  for (const b of buttons) if ((b.ariaPressed === "true") !== (playing && b.dataset.mix === music.mix)) b.ariaPressed = String(b.ariaPressed !== "true");
  put(listen, playing ? "Stop" : "Listen");
}

// The music is on from the start. A browser that wants a press first gets its music with the first press,
// touch or key, wherever it lands. Once someone has said stop, nothing starts it but them.
let quiet = false;
function play(mix) {
  quiet = false;
  if (document.hidden) return;
  if (!music.now()) flat = 1; // the first kick knocks the poster flat
  music.play(true, mix);
}
function stop() {
  quiet = true;
  music.play(false);
}
for (const kind of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(kind, (event) => {
  if (!quiet && !music.playing && event.key !== " " && !event.target.closest?.(".controls, a")) play();
}, true);
document.addEventListener("visibilitychange", () => { if (document.hidden) music.play(false); else if (!quiet) play(); });
buttons.forEach((b) => b.addEventListener("click", () => (b.ariaPressed === "true" ? stop() : play(b.dataset.mix))));
listen.addEventListener("click", () => (music.playing ? stop() : play()));

// Tap a letter to call it; drag to slide the filter, higher up for more bite. Arrow keys slide it too.
const hand = { down: false, held: false, x: 0, bite: 0, grip: 0 };
function grab(x, y) {
  Object.assign(hand, { held: true, x, bite: Math.min(1, Math.max(0, 1 - y / height)) });
  music.filter(x / width, hand.bite);
}
function release() {
  if (hand.held) music.filter(1, 0);
  Object.assign(hand, { down: false, held: false });
}

canvas.addEventListener("click", () => { if (!music.playing) play(); });

canvas.addEventListener("pointerdown", (event) => {
  if (!music.playing || event.button) return;
  canvas.setPointerCapture(event.pointerId);
  hand.down = { x: event.offsetX, y: event.offsetY };
  const { letters, into, view } = moment();
  const near = letters.map((letter) => {
    const { x, y, up } = shake.look(letter, into, view);
    return { char: letter.char, far: Math.hypot(x - event.offsetX, ((y - event.offsetY) * cell) / (cell + (view.tall - cell) * up)) };
  }).sort((a, b) => a.far - b.far)[0];
  if (near.far < cell) music.call(near.char);
});
canvas.addEventListener("pointermove", ({ offsetX: x, offsetY: y }) => {
  if (hand.down && (hand.held || Math.hypot(x - hand.down.x, y - hand.down.y) > 8)) grab(x, y);
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, release);

addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const slide = { ArrowLeft: -0.03, ArrowRight: 0.03 }[event.key];
  if (slide && music.playing) grab(Math.min(width, Math.max(0, (hand.x || width / 2) + slide * width)), height / 2);
  if (event.repeat) return;
  if (event.key === " " && !event.target.closest("button, a")) event.preventDefault(), music.playing ? stop() : play();
  else if (event.key === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  else if (/^[a-z]$/i.test(event.key) && music.playing) music.call(event.key.toUpperCase());
});
addEventListener("keyup", (event) => { if (event.key.startsWith("Arrow")) release(); });
await document.fonts.load(face("normal", 20)).catch(() => {});
layout();
new ResizeObserver(layout).observe(frame);
const lined = lines(canvas, `
uniform sampler2D uSheet;
uniform float uTime, uSide, uReach, uKick;
vec2 field(vec2 p) {
  float sea = (0.014 + 0.01 * uKick) * (sin(p.y * 5.0 + uTime * 0.7) + 0.6 * sin(p.y * 11.0 - p.x * 3.0 - uTime * 0.5));
  vec3 letter = texture(uSheet, (p + vec2(sea, 0.0)) * min(uRes.x, uRes.y) / uRes * vec2(0.5, -0.5) + 0.5).rgb;
  float weight = 3.0 * letter.g - 1.0, ink = weight < 0.0 ? 1.0 : min(weight / 1.3, 1.0);
  float deep = uReach * (2.0 * letter.r - 1.0 + mix(-0.25, 0.12, ink)), kind = 3.0 * letter.b;
  float ground = kind < 1.0 ? -kind : kind < 2.0 ? mix(-1.0, 0.5, kind - 1.0) : mix(0.5, 1.2, kind - 2.0);
  return vec2(sea - 1.7 * uSide * max(deep, 0.0), mix(ground, weight, smoothstep(0.0, 0.1 * uReach, deep)));
}`);
let reading, flat = 0;
play();
loop((dt, time) => {
  hand.grip += ((hand.held ? 1 : 0) - hand.grip) * (1 - Math.exp(-dt / 0.08));
  follow();
  const side = lay(), open = door(dt);
  flat *= Math.exp(-dt / 0.2);
  lined?.draw({ uSheet: sheet, uTime: calm() ? 3 : time, uSide: side, uReach: (2 * REACH * cell) / Math.min(width, height), uKick: kick, uSplit: open }, open * (1 - flat), dt);
  engrave();
  const { phrase } = moment();
  if (music.playing && phrase && phrase !== reading) canvas.ariaLabel = `${(reading = phrase).text} (Meditations, ${phrase.source})`;
});

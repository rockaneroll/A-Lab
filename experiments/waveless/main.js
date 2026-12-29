import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines } from "../../src/lines.js";
import { calm, loop } from "../../src/loop.js";
import { player } from "./player.js";
import { PHRASE, RAIN, ROUND, STRIKE, lights, place, round, wet, wrap } from "./score.js";
import { REACH, TALLER, WIDE, stamps } from "./relief.js";
import { passages, supply } from "./text.js";
import { mixes } from "./track.js";

const canvas = document.querySelector("canvas");
const about = document.querySelector("#about");
// The letters are laid on a page nobody sees; the lines read it and bend.
const sheet = document.createElement("canvas");
const context = sheet.getContext("2d", { alpha: false });
const buttons = [...document.querySelectorAll("[data-mix]")];

let columns = 20, cell, stamp, views, rounds = [];
const score = (n) => (rounds[n] ??= round(columns, n));
const music = player(score);

const STACK = 0.42, LINE = 1.16; // cells from layer to layer in the heap, and at least from row to row on the page

/** Picks the column count that lets the letters be largest, then stretches every passage to fill the page. */
function layout() {
  sheet.width = innerWidth;
  sheet.height = innerHeight;

  const top = document.querySelector("#names h1").offsetHeight * 2 + 16, bottom = innerHeight - document.querySelector("footer").offsetHeight - 4;
  const kept = passages.map((_, k) => Object.values(supply(k + 1)).reduce((a, b) => a + b, 0));
  const heap = (k, c) => (k < passages.length - 1 ? (kept[k] / c + 2) * STACK + 1 : 0.4);
  let rows;
  cell = 0;
  for (let c = 14; c <= 30; c++) {
    const each = passages.map(({ text }) => wrap(text, c).rows);
    const size = Math.min((innerWidth - 40) / c, (bottom - top) / Math.max(...each.map((n, k) => n * LINE + heap(k, c))));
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
      floor: innerHeight + cell,
      still: calm(),
    };
  });
  rounds = [];
  stamp = stamps(cell, face);
}

const face = (width, size) => `640 ${width} ${size}px Archivo, Arial, sans-serif`;
const quiet = { hop: 0 };

const POSTER = 10; // before the first play the page shows this second, with the first passage standing

/** Where the music is: the passage on the page, or none while letters rain back in. */
function moment() {
  const now = music.now() || POSTER, number = Math.floor(now / ROUND), t = now - number * ROUND;
  const k = Math.floor(Math.min(t, RAIN) / PHRASE), phrase = score(number).phrases[k];
  return { now, t, k, into: t - k * PHRASE, phrase, letters: phrase?.letters ?? score(number).next, page: views[k] };
}

/**
 * Lays the letters out. The louder a letter's ink, the heavier and deeper the lines draw it,
 * and it swells when its player sounds. A dragging hand is a filter: letters to its left
 * pass, those to its right thin away.
 */
function lay() {
  const { now, t, k, into, phrase, letters, page } = moment();
  const lit = music.playing && !page.still ? lights(t, mixes[music.mix].line > 0) : quiet;
  // Red is the letters' depth, green their ink. In the heap letters lie flat; on the page they stand tall.
  const low = Math.round(0.8 * STACK * cell);
  const put = (char, x, y, up, ink, scale = 1) => {
    const tall = low + (page.tall - low) * up, w = WIDE * cell * scale, h = (tall + TALLER * cell) * scale;
    context.drawImage(stamp(char, up > 0 ? page.tall : low), x - w / 2, y - h / 2, w, h);
    context.fillStyle = `rgb(0 ${255 * ink} 0)`;
    context.fillRect(x - (cell * scale) / 2, y - (tall * scale) / 2 - 2, cell * scale, tall * scale + 4);
  };
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#000";
  context.fillRect(0, 0, innerWidth, innerHeight);
  context.globalCompositeOperation = "lighten";

  for (const letter of letters) {
    const { x, y, up } = place(letter, into, page), wetness = wet(letter, into);
    const since = now - (music.called[letter.char] ?? Infinity), called = since < 0 ? 0 : Math.exp(-since / 0.3);
    const glow = Math.max(called, wetness > 0 ? (lit[letter.char] ?? 0) : 0);
    const past = (x - hand.x) / cell;
    const pass = 1 - hand.grip / (1 + Math.exp(-past / 0.6)), peak = hand.grip * hand.bite * Math.exp(-((past / 1.3) ** 2));
    // The heap lies on the speaker: every kick throws it, the top layers highest.
    const lies = wetness > 0 ? null : (into < STRIKE && letter.heap) || letter.rest;
    const hop = lies && y >= page.layer(lies.layer) - 1 ? lit.hop * cell * (0.1 + 0.09 * lies.layer) : 0;
    put(
      letter.char, x, y - hop - (page.still ? 0 : called * cell * 0.4), up,
      Math.min(1, Math.max(0.2 + (0.2 + 0.6 * Math.max(wetness, glow)) * pass, peak)),
      1 + 0.12 * Math.max(glow, peak),
    );
  }

  const seen = phrase && into >= STRIKE ? Math.max(0, wet({ cell: true, lands: STRIKE, leaves: 25, dries: 0.6 }, into)) : 0;
  const words = !music.playing ? welcome : seen > 0.1 ? `Marcus Aurelius, ${phrase.source}` : "";
  if (about.textContent !== words) about.textContent = words;
  // Every passage that lands turns the letters over: raised, sunk, raised.
  return { side: (k + (phrase && into >= STRIKE ? 1 : 0)) % 2 ? -1 : 1, kick: lit.hop };
}
const welcome = about.textContent;

function play(on, mix) {
  if (!music.now()) flat = 1; // the first kick knocks the poster flat
  music.play(on, mix);
  buttons.forEach((b) => b.setAttribute("aria-pressed", on && b.dataset.mix === music.mix));
}
buttons.forEach((b) => b.addEventListener("click", () => play(b.getAttribute("aria-pressed") !== "true", b.dataset.mix)));

// Tap a letter to call it; drag to slide the filter, higher up for more bite. Arrow keys slide it too.
const hand = { down: false, held: false, x: 0, bite: 0, grip: 0 };
function grab(x, y) {
  Object.assign(hand, { held: true, x, bite: Math.min(1, Math.max(0, 1 - y / innerHeight)) });
  music.filter(x / innerWidth, hand.bite);
}
function release() {
  if (hand.held) music.filter(1, 0);
  Object.assign(hand, { down: false, held: false });
}

canvas.addEventListener("click", () => { if (!music.playing) play(true); });

canvas.addEventListener("pointerdown", (event) => {
  if (!music.playing || event.button) return;
  canvas.setPointerCapture(event.pointerId);
  hand.down = { x: event.clientX, y: event.clientY };
  const { letters, into, page } = moment();
  const near = letters.map((letter) => {
    const { x, y, up } = place(letter, into, page);
    return { char: letter.char, far: Math.hypot(x - event.clientX, ((y - event.clientY) * cell) / (cell + (page.tall - cell) * up)) };
  }).sort((a, b) => a.far - b.far)[0];
  if (near.far < cell) music.call(near.char);
});
canvas.addEventListener("pointermove", ({ clientX: x, clientY: y }) => {
  if (hand.down && (hand.held || Math.hypot(x - hand.down.x, y - hand.down.y) > 8)) grab(x, y);
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, release);

addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const slide = { ArrowLeft: -0.03, ArrowRight: 0.03 }[event.key];
  if (slide && music.playing) grab(Math.min(innerWidth, Math.max(0, (hand.x || innerWidth / 2) + slide * innerWidth)), innerHeight / 2);
  if (event.repeat) return;
  if (event.key === " " && !event.target.closest("button, a")) event.preventDefault(), play(!music.playing);
  else if (event.key === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  else if (/^[a-z]$/i.test(event.key) && music.playing) music.call(event.key.toUpperCase());
});
addEventListener("keyup", (event) => { if (event.key.startsWith("Arrow")) release(); });
addEventListener("resize", layout);

await document.fonts.load(face("normal", 20)).catch(() => {});
layout();
const lined = lines(canvas, `
uniform sampler2D uSheet;
uniform float uTime, uSide, uReach, uKick;
vec2 field(vec2 p) {
  float sea = (0.014 + 0.01 * uKick) * (sin(p.y * 5.0 + uTime * 0.7) + 0.6 * sin(p.y * 11.0 - p.x * 3.0 - uTime * 0.5));
  vec2 letter = texture(uSheet, (p + vec2(sea, 0.0)) * min(uRes.x, uRes.y) / uRes * vec2(0.5, -0.5) + 0.5).rg;
  float ink = letter.g, deep = uReach * (2.0 * letter.r - 1.0 + mix(-0.25, 0.12, ink));
  return vec2(sea - 1.7 * uSide * max(deep, 0.0), 1.3 * ink * smoothstep(0.0, 0.1 * uReach, deep));
}`);
let reading, side = 1, flat = 0;
if (lined) loop((dt, time) => {
  hand.grip += ((hand.held ? 1 : 0) - hand.grip) * (1 - Math.exp(-dt / 0.08));
  const now = lay(), open = door(dt);
  flat *= Math.exp(-dt / 0.2);
  side += (now.side - side) * (1 - Math.exp(-dt / 0.09));
  lined.draw({ uSheet: sheet, uTime: calm() ? 3 : time, uSide: side, uReach: (2 * REACH * cell) / Math.min(innerWidth, innerHeight), uKick: now.kick, uSplit: open }, open * (1 - flat), dt);
  const { phrase } = moment();
  if (music.playing && phrase && phrase !== reading) canvas.ariaLabel = `${(reading = phrase).text} (Meditations, ${phrase.source})`;
});

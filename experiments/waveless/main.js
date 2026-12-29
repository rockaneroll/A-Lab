import { calm, loop } from "../../src/loop.js";
import { player } from "./player.js";
import { PHRASE, RAIN, ROUND, STRIKE, lights, place, round, wet, wrap } from "./score.js";
import { passages, supply } from "./text.js";
import { mixes } from "./track.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const buttons = [...document.querySelectorAll("[data-mix]")];

let columns = 20, cell, view, views, rounds = [];
const score = (n) => (rounds[n] ??= round(columns, n));
const music = player(score);

/** Picks the column count that lets the letters be largest, then lays every passage out on it. */
function layout() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.textAlign = "center";
  context.textBaseline = "middle";

  const top = Math.max(94, innerHeight * 0.11), bottom = innerHeight - document.querySelector("footer").offsetHeight - 4;
  const kept = passages.map((_, k) => Object.values(supply(k + 1)).reduce((a, b) => a + b, 0));
  let tall = 0;
  cell = 0;
  for (let c = 14; c <= 30; c++) {
    const rows = passages.map(({ text }) => wrap(text, c).rows);
    const lines = Math.max(...rows.map((n, k) => n * 1.16 + (kept[k] / c + 2) * 0.42 + 1.4));
    const size = Math.min((innerWidth - 40) / c, (bottom - top) / lines, 44);
    if (size >= cell) [cell, columns, tall] = [size, c, Math.max(...rows)];
  }
  const left = (innerWidth - cell * columns) / 2 + cell / 2;
  const row = (r) => top + cell / 2 + r * cell * 1.16;
  view = {
    row,
    column: (c) => left + c * cell,
    layer: (l) => bottom - cell * (0.5 + l * 0.42),
    sky: -cell,
    floor: innerHeight + cell,
    still: calm(),
  };
  rounds = [];
  views = score(0).phrases.map(({ rows }) => ({ ...view, row: (r) => row(r + Math.floor((tall - rows) / 2)) }));
}

const inks = ["--ink", "--ground"].map((name) => getComputedStyle(document.body).getPropertyValue(name));
const face = (weight, size) => `${weight} ${size}px Archivo, Arial, sans-serif`;
const quiet = { hop: 0 };

/** Where the music is: the passage on the page, or none while letters rain back in. */
function moment() {
  const now = music.now(), number = Math.floor(now / ROUND), t = now - number * ROUND;
  const k = Math.floor(Math.min(t, RAIN) / PHRASE), phrase = score(number).phrases[k];
  return { now, t, k, into: t - k * PHRASE, phrase, letters: phrase?.letters ?? score(number).next, page: views[k] ?? view };
}

/**
 * Draws the page. Wet letters are dark and full, and each swells when its player
 * sounds. A dragging hand is a filter: letters to its left pass, those to its right thin away.
 */
function draw() {
  const { now, t, k, into, phrase, letters, page } = moment();
  const lit = music.playing && !view.still ? lights(t, mixes[music.mix].line > 0) : quiet;
  const size = cell * 0.9;
  // Every passage that lands turns the page over: pale stone, dark stone, pale stone.
  const turned = (k + (phrase && into >= STRIKE ? 1 : 0)) % 2;
  document.body.classList.toggle("turned", turned === 1);
  context.clearRect(0, 0, innerWidth, innerHeight);
  context.fillStyle = inks[turned];

  const inked = letters.map((letter) => {
    const { x, y } = place(letter, into, page), wetness = wet(letter, into);
    const since = now - (music.called[letter.char] ?? Infinity), called = since < 0 ? 0 : Math.exp(-since / 0.3);
    const glow = Math.max(called, wetness > 0 ? (lit[letter.char] ?? 0) : 0);
    const past = (x - hand.x) / cell;
    const pass = 1 - hand.grip / (1 + Math.exp(-past / 0.6)), peak = hand.grip * hand.bite * Math.exp(-((past / 1.3) ** 2));
    // The heap lies on the speaker: every kick throws it, the top layers highest.
    const lies = wetness > 0 ? null : (into < STRIKE && letter.heap) || letter.rest;
    const hop = lies && y >= view.layer(lies.layer) - 1 ? lit.hop * cell * (0.1 + 0.09 * lies.layer) : 0;
    return {
      char: letter.char, x, y: y - hop - (view.still ? 0 : called * cell * 0.4), size: Math.round(size * (1 + 0.22 * Math.max(glow, peak))),
      weight: 200 + 50 * Math.round(Math.max(Math.max(wetness * 9, glow * 14) * pass, peak * 14)),
      ink: Math.max(0.1 + (0.24 + 0.66 * Math.max(wetness, glow)) * pass, peak),
    };
  }).sort((a, b) => a.weight - b.weight || a.size - b.size);
  let font = "";
  for (const { char, x, y, size, weight, ink } of inked) {
    const wanted = face(weight, size);
    if (wanted !== font) context.font = font = wanted;
    context.globalAlpha = ink;
    context.fillText(char, x, y);
  }

  const mark = phrase ? wet({ cell: true, lands: STRIKE, leaves: 25, dries: 0.6 }, into) : 0;
  if (into < STRIKE || mark <= 0) return;
  context.globalAlpha = mark;
  context.font = face(400, size);
  for (const { char, column, row } of phrase.marks) context.fillText(char, view.column(column) + cell * 0.52, page.row(row));
  context.font = face(400, Math.max(13, cell * 0.42));
  context.textAlign = "left";
  context.fillText(phrase.source, view.column(0) - cell * 0.3, page.row(phrase.rows) + cell * 0.1);
  context.textAlign = "center";
}

function play(on, mix) {
  music.play(on, mix);
  buttons.forEach((b) => b.setAttribute("aria-pressed", on && b.dataset.mix === music.mix));
  document.body.classList.toggle("playing", on);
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
    const { x, y } = place(letter, into, page);
    return { char: letter.char, far: Math.hypot(x - event.clientX, y - event.clientY) };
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

await document.fonts.load(face(400, 20)).catch(() => {});
layout();
let reading;
loop((dt) => {
  hand.grip += ((hand.held ? 1 : 0) - hand.grip) * (1 - Math.exp(-dt / 0.08));
  draw();
  const { phrase } = moment();
  if (music.playing && phrase && phrase !== reading) canvas.ariaLabel = `${(reading = phrase).text} Meditations, ${phrase.source}.`;
});

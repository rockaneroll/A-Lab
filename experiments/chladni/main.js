import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines } from "../../src/lines.js";
import { listen } from "../../src/listen.js";
import { calm, loop } from "../../src/loop.js";
import { fours, staff } from "../../src/staff.js";
import { player } from "../waveless/player.js";
import { knock, modes, scatter, shake, spread, weigh } from "./field.js";
import { plate } from "./plate.glsl.js";

const [canvas, scale, bed] = document.querySelectorAll("canvas");
const pitch = document.querySelector("#pitch");
const readout = document.querySelector("output");
const figure = document.querySelector("#mode");
const own = document.querySelector("#tone");

const grains = scatter(matchMedia("(max-width: 600px)").matches ? 22000 : 46000);
const CELLS = 176;
const sand = { width: CELLS, height: CELLS, data: new Uint8Array(CELLS * CELLS) };

const view = lines(canvas, plate);

// The scale: every mode is a note, and the finer its figure the higher it stands. The one that rings is lit.
const NOTES = modes.length, fine = ({ m, n }) => Math.hypot(m, n), [least, most] = [modes[0], modes.at(-1)].map(fine);
const [writeScale, writeBed] = [staff(scale, NOTES), staff(bed, NOTES)];
function engrave() {
  const { width, height } = box(), long = Math.max(width, height), here = Number(pitch.value);
  writeScale(fours(modes.map((mode, i) => ({ rise: (fine(mode) - least) / (most - least), lit: i === here ? 1 : 0 })), (k) => ({ tone: k === here >> 2 ? 1 : 0.55 })), here);
  writeBed(fours(spread(sand.data, CELLS, NOTES, width / long, height / long).map((rise) => ({ rise }))));
}
const box = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });

const mode = { from: null, to: null, mix: 1 };
const triple = ({ m, n, sign }) => [m, n, sign];

let audio, tone, level;
function tune() {
  const next = modes[pitch.value];
  if (next !== mode.to) Object.assign(mode, { from: mode.to ?? next, to: next, mix: 0 });
  readout.textContent = `${next.hz} Hz`;
  figure.textContent = `Mode ${next.m}:${next.n}`;
  pitch.setAttribute("aria-valuetext", `${next.hz} Hz, mode ${next.m}:${next.n}`);
  tone?.frequency.setTargetAtTime(next.hz, audio.currentTime, 0.04);
}

// The plate is heard alone: while its own note sounds the band is silent, and then it plays on.
const music = player("ambient"), { play, stop, begin, show } = listen(music, () => ring(false));
const ringing = () => own.ariaPressed === "true";
let waiting = false;
function ring(on) {
  if (on === ringing()) return;
  own.ariaPressed = String(on);
  if (on) {
    waiting = !music.quiet;
    stop();
  } else if (waiting) play();
  if (!audio) {
    audio = new AudioContext();
    level = new GainNode(audio, { gain: 0 });
    tone = new OscillatorNode(audio, { frequency: modes[pitch.value].hz });
    tone.connect(level).connect(audio.destination);
    tone.start();
  }
  audio.resume();
  level.gain.setTargetAtTime(on ? 0.07 : 0, audio.currentTime, 0.08);
}
own.addEventListener("click", () => ring(!ringing()));
addEventListener("pagehide", () => ring(false));

const hand = { x: 0, y: 0, down: 0 };
canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener("pointermove", (e) => {
  if (!e.buttons) return;
  const { width, height } = box(), long = Math.max(width, height), short = Math.min(width, height);
  const x = e.offsetX - width / 2, y = e.offsetY - height / 2;
  Object.assign(hand, { x: (2 * x) / short, y: (-2 * y) / short, down: 1 });
  knock(grains, x / long + 0.5, y / long + 0.5, (0.11 * short) / long, 0.05);
});

pitch.max = modes.length - 1;
pitch.value = modes.findIndex(({ m, n }) => m === 3 && n === 5);
pitch.addEventListener("input", tune);
tune();
for (let i = 0; i < 40; i++) shake(grains, mode.to);
for (let i = 0; i < 30; i++) weigh(grains, sand.data, CELLS);
begin();
loop((dt, time) => {
  show();
  if (!view) return;
  shake(grains, mode.to);
  weigh(grains, sand.data, CELLS);
  mode.mix = calm() ? 1 : Math.min(1, mode.mix + dt * 1.6);
  hand.down *= Math.exp(-dt * 5);
  const swing = calm() ? 0 : ringing() ? Math.sin(time * 21) : music.levels().kick;
  view.draw({
    uSand: sand, uFrom: triple(mode.from), uTo: triple(mode.to), uMix: mode.mix * mode.mix * (3 - 2 * mode.mix),
    uHand: [hand.x, hand.y, hand.down], uSwing: 1 + 0.16 * swing,
  }, door(dt), dt);
  engrave();
});

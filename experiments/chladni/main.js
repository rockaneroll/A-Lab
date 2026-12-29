import "../../src/names.js";
import { door } from "../../src/door.js";
import { lines } from "../../src/lines.js";
import { calm, loop } from "../../src/loop.js";
import { knock, modes, scatter, shake, weigh } from "./field.js";

const canvas = document.querySelector("canvas");
const pitch = document.querySelector("#pitch");
const readout = document.querySelector("output");
const sound = document.querySelector("#sound");

const grains = scatter(matchMedia("(max-width: 600px)").matches ? 22000 : 46000);
const CELLS = 176;
const sand = { width: CELLS, height: CELLS, data: new Uint8Array(CELLS * CELLS) };

// The plate is as wide as the longer side of the page. Its swing bends the
// lines; the sand lying on it makes them heavy.
const view = lines(canvas, `
uniform sampler2D uSand;
uniform vec3 uFrom, uTo, uHand;
uniform float uMix, uSwing;
float swing(vec2 q, vec3 mode) {
  return cos(mode.y * PI * q.x) * cos(mode.x * PI * q.y) + mode.z * cos(mode.x * PI * q.x) * cos(mode.y * PI * q.y);
}
float lying(vec2 q) {
  float all = 2.0 * texture(uSand, q).r, cell = 1.0 / float(textureSize(uSand, 0).x);
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * PI / 6.0;
    all += texture(uSand, q + cell * (i % 2 == 0 ? 1.4 : 3.2) * vec2(cos(turn), sin(turn))).r;
  }
  return all / 14.0;
}
vec2 field(vec2 p) {
  float size = 2.0 * max(uRes.x, uRes.y) / min(uRes.x, uRes.y);
  vec2 q = p / size * vec2(1, -1) + 0.5, away = p - uHand.xy;
  float w = mix(swing(q, uFrom), swing(q, uTo), uMix), rate = PI * mix(uFrom.y, uTo.y, uMix) / size;
  float part = 0.14 * uHand.z * away.x / (length(away) + 0.05) * exp(-dot(away, away) / 0.03);
  return vec2(1.5 / rate * uSwing * (sqrt(w * w + 0.0025) - 0.05) - part, smoothstep(0.02, 0.25, lying(q)));
}`);

const mode = { from: null, to: null, mix: 1 };
const triple = ({ m, n, sign }) => [m, n, sign];

let audio, tone, level;
function tune() {
  const next = modes[pitch.value];
  if (next !== mode.to) Object.assign(mode, { from: mode.to ?? next, to: next, mix: 0 });
  readout.textContent = `${next.hz} Hz, mode ${next.m}:${next.n}`;
  pitch.setAttribute("aria-valuetext", readout.textContent);
  tone?.frequency.setTargetAtTime(next.hz, audio.currentTime, 0.04);
}

sound.addEventListener("click", () => {
  const on = sound.getAttribute("aria-pressed") !== "true";
  sound.setAttribute("aria-pressed", on);
  if (!audio) {
    audio = new AudioContext();
    level = new GainNode(audio, { gain: 0 });
    tone = new OscillatorNode(audio, { frequency: modes[pitch.value].hz });
    tone.connect(level).connect(audio.destination);
    tone.start();
  }
  audio.resume();
  level.gain.setTargetAtTime(on ? 0.07 : 0, audio.currentTime, 0.08);
});

const hand = { x: 0, y: 0, down: 0 };
canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener("pointermove", (e) => {
  if (!e.buttons) return;
  const long = Math.max(innerWidth, innerHeight), short = Math.min(innerWidth, innerHeight);
  const x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2;
  Object.assign(hand, { x: (2 * x) / short, y: (-2 * y) / short, down: 1 });
  knock(grains, x / long + 0.5, y / long + 0.5, (0.11 * short) / long, 0.05);
});

pitch.max = modes.length - 1;
pitch.value = modes.findIndex(({ m, n }) => m === 3 && n === 5);
pitch.addEventListener("input", tune);
tune();
for (let i = 0; i < 40; i++) shake(grains, mode.to);
for (let i = 0; i < 30; i++) weigh(grains, sand.data, CELLS);
if (view) loop((dt, time) => {
  shake(grains, mode.to);
  weigh(grains, sand.data, CELLS);
  mode.mix = calm() ? 1 : Math.min(1, mode.mix + dt * 1.6);
  hand.down *= Math.exp(-dt * 5);
  const ringing = sound.getAttribute("aria-pressed") === "true" && !calm();
  view.draw({
    uSand: sand, uFrom: triple(mode.from), uTo: triple(mode.to), uMix: mode.mix * mode.mix * (3 - 2 * mode.mix),
    uHand: [hand.x, hand.y, hand.down], uSwing: 1 + (ringing ? 0.16 * Math.sin(time * 21) : 0),
  }, door(dt), dt);
});

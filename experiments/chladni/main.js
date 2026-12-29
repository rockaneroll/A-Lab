import { loop } from "../../src/loop.js";
import { knock, modes, scatter, shake } from "./field.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const pitch = document.querySelector("#pitch");
const readout = document.querySelector("output");
const sound = document.querySelector("#sound");

const grains = scatter(matchMedia("(max-width: 560px)").matches ? 22000 : 46000);
let image, plate, side, left, top;

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  const room = Math.min(innerWidth - 32, innerHeight - (innerWidth < innerHeight ? 300 : 150));
  side = Math.round(Math.max(160, room) * ratio);
  left = Math.round((canvas.width - side) / 2);
  top = Math.round((canvas.height - side) / 2);
  Object.assign(context, { shadowColor: "rgb(16 21 28 / 0.45)", shadowBlur: 40 * ratio, shadowOffsetY: 18 * ratio });
  image = context.createImageData(side, side);
  plate = new Uint32Array(side * side);
  // Brushed steel: every row its own shade, with light falling off to one corner.
  for (let y = 0; y < side; y++) {
    const brush = (Math.random() - 0.5) * 7;
    for (let x = 0; x < side; x++) {
      const v = 216 + brush + 14 * (1 - (x + y) / side) + (Math.random() - 0.5) * 5;
      plate[y * side + x] = (255 << 24) | (Math.min(255, v + 5) << 16) | (Math.min(255, v + 2) << 8) | Math.min(255, v);
    }
  }
}

function paint() {
  const pixels = new Uint32Array(image.data.buffer);
  pixels.set(plate);
  const size = side > 900 ? 2 : 1;
  for (let i = 0; i < grains.length; i += 2) {
    const x = Math.min(side - size, (grains[i] * side) | 0);
    const y = Math.min(side - size, (grains[i + 1] * side) | 0);
    const blue = 150 + ((i * 37) % 90);
    const color = (255 << 24) | (blue << 16) | ((18 + ((i * 13) % 26)) << 8) | (14 + ((i * 7) % 30));
    for (let v = 0; v < size; v++) for (let u = 0; u < size; u++) pixels[(y + v) * side + x + u] = color;
  }
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillRect(left, top, side, side); // only its shadow shows
  context.putImageData(image, left, top);
}

let audio, tone, level;
function tune() {
  const mode = modes[pitch.value];
  readout.textContent = `${mode.hz} Hz, mode ${mode.m}:${mode.n}`;
  pitch.setAttribute("aria-valuetext", readout.textContent);
  tone?.frequency.setTargetAtTime(mode.hz, audio.currentTime, 0.04);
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

canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener("pointermove", (e) => {
  if (!e.buttons) return;
  const ratio = canvas.width / innerWidth;
  knock(grains, (e.clientX * ratio - left) / side, (e.clientY * ratio - top) / side, 0.09, 0.07);
});

pitch.max = modes.length - 1;
pitch.value = 13;
pitch.addEventListener("input", tune);
addEventListener("resize", resize);
resize();
tune();
for (let i = 0; i < 40; i++) shake(grains, modes[pitch.value]);
loop(() => { shake(grains, modes[pitch.value]); paint(); });

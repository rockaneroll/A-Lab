// The plate at the size of a stamp: it rings one mode after another by itself, and on the bass while music plays.
import { lines } from "../../src/lines.js";
import { amplitude, knock, modes, scatter, shake, weigh } from "./field.js";
import { plate } from "./plate.glsl.js";

const CELLS = 104;
const few = modes.filter(({ m, n }) => n >= 3 && n <= 6 && n - m > 1); // those that read at a glance
const any = () => few[Math.floor(Math.random() * few.length)];
const triple = ({ m, n, sign }) => [m, n, sign];

export function preview(canvas) {
  const view = lines(canvas, plate), grains = scatter(9000), sand = { width: CELLS, height: CELLS, data: new Uint8Array(CELLS * CELLS) };
  let from = any(), to = from, mix = 1, wait = 0;
  for (let i = 0; i < 60; i++) shake(grains, to);
  for (let i = 0; i < 30; i++) weigh(grains, sand.data, CELLS);

  return {
    draw({ dt, time, heard, open }) {
      wait += dt;
      if (heard.playing ? heard.struck.bass && wait > 2.6 : wait > 5) [from, to, mix, wait] = [to, any(), 0, 0];
      mix = Math.min(1, mix + dt * (heard.playing ? 5 : 1.4));
      if (heard.struck.kick) knock(grains, Math.random(), Math.random(), 0.3, 0.03);
      if (dt) for (let i = heard.playing ? 3 : 1; i > 0; i--) shake(grains, to);
      weigh(grains, sand.data, CELLS);
      view?.draw({
        uSand: sand, uFrom: triple(from), uTo: triple(to), uMix: mix * mix * (3 - 2 * mix),
        uHand: [0, 0, 0], uSwing: 0.65 * (1 + 0.5 * heard.bass * Math.sin(time * 40)),
      }, open, dt);
    },
    say: () => `${to.hz} Hz, mode ${to.m}:${to.n}`,
    shown: () => to.hz,
    /** The figure for the notes: sand on the quiet parts of a plate as wide as the sheet. */
    shape({ width, height }) {
      const mode = to, size = Math.max(width, height), step = 0.004;
      return (px, py) => {
        const x = (px - width / 2) / size + 0.5, y = (py - height / 2) / size + 0.5, a = amplitude(mode, x, y);
        const steep = Math.hypot(amplitude(mode, x + step, y) - a, amplitude(mode, x, y + step) - a) / step;
        return Math.abs(a) < 0.036 * Math.max(steep, 5) ? (a > 0 ? 1 : 0) : -1;
      };
    },
  };
}

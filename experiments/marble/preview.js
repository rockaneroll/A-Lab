// A small tray that combs itself, stroke by stroke, and combs itself out again. Kicks push the comb.
import { lines } from "../../src/lines.js";

const MOST = 11, TAU = 2 * Math.PI;

// Every stroke of the comb and every drop is undone, the last one first, to find
// which straight line this point of the water came from.
const field = `
uniform vec4 uStroke[${MOST}];
uniform int uStrokes;
vec2 field(vec2 p) {
  vec2 q = 0.5 * p * vec2(1, -1);
  for (int i = uStrokes - 1; i >= 0; i--) {
    vec4 o = uStroke[i];
    if (o.x == 0.0) q.x -= o.y * cos(q.y / o.z * PI + o.w);
    else if (o.x == 1.0) q.y -= o.y * cos(q.x / o.z * PI + o.w);
    else {
      vec2 d = q - o.zw;
      float l = dot(d, d), a = o.y * o.y;
      if (l < a) return vec2(2.0 * sqrt(l) - p.x + 0.5 * uPitch, 1.25);
      q = o.zw + d * sqrt(1.0 - a / l);
    }
  }
  return vec2(2.0 * q.x - p.x, 0.62 + 0.62 * sin(9.0 * q.x));
}`;

/** The next stroke: every fourth is a drop of ink, the first two are wide. */
function stroke(i) {
  const toss = Math.random, big = i < 2;
  if (i % 4 === 2) return [2, 0.2 + 0.1 * toss(), 0.9 * toss() - 0.45, 0.5 * toss() - 0.25];
  return [i % 2, (big ? 0.2 : 0.07) * (toss() < 0.5 ? -1 : 1), big ? 0.62 + 0.3 * toss() : 0.2 + 0.16 * toss(), TAU * toss()];
}

export function preview(canvas) {
  const view = lines(canvas, field), values = new Float32Array(4 * MOST);
  const plan = [0, 1, 2, 3, 4].map(stroke), seen = Array.from({ length: 3 }, () => TAU * Math.random());
  let grown = 5, back = false;

  return {
    draw({ dt, heard, open }) {
      grown += (back ? -1 : 1) * dt * (heard.playing ? 0.25 + 3.2 * heard.kick : 0.4);
      if (heard.struck.kick && Math.random() < 0.2) back = !back;
      if (grown > MOST - 1) back = true;
      if (grown < 2) [back, plan.length] = [false, 2];
      const count = Math.min(MOST, Math.ceil(Math.max(2, grown)));
      while (plan.length < count) plan.push(stroke(plan.length));
      plan.slice(0, count).forEach(([kind, size, a, b], i) => {
        const part = Math.min(1, Math.max(0, grown - i)), ease = part * part * (3 - 2 * part);
        values.set([kind, size * (kind === 2 ? Math.sqrt(ease) : ease), a, b], 4 * i);
      });
      view?.draw({ uStroke: values, uStrokes: count }, open, dt);
    },
    say: () => `${Math.max(1, Math.round(grown))} strokes`,
    /** The figure for the notes: bands of ink after the comb. */
    shape({ height }) {
      const [a, b, c] = seen;
      return (px, py) => {
        const x = px / height, y = py / height;
        const s = Math.sin(12.5 * (x + 0.17 * Math.sin(5.2 * y + a) + 0.05 * Math.sin(13 * y + b)) + 1.1 * Math.sin(4.1 * y - 3 * x + c));
        return s > 0.1 ? (s > 0.75 ? 1 : 0) : -1;
      };
    },
  };
}

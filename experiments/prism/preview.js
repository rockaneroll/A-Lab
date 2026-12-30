// One sheet of light through a pair of prisms: the first folds it over itself, the second lays it straight again.
import { THIN, page, shade } from "../../src/lines.js";
import { index, trace } from "./optics.js";

const BASE = 0.646; // the angle at the foot of the glass
const n = index(500), out = Math.tan(Math.asin(n * Math.sin(BASE)) - BASE), slope = Math.tan(BASE);
const gap = (1 - out * slope) / out; // how far apart the two must stand, for a glass that is 1 wide on each side

export function preview(canvas) {
  const context = canvas.getContext("2d");
  let angle = 0, jump = 0;

  function draw({ dt, time, heard, open }) {
    if (heard.struck.hat && Math.random() < 0.5) jump = 0.14 * (Math.random() - 0.5);
    else jump *= Math.exp(-dt / 0.14);
    angle = 0.014 * Math.sin(time * 0.4) + jump;

    const { clientWidth: w, clientHeight: h } = canvas, { pitch, ground, faint, ink } = page(canvas), ratio = Math.min(devicePixelRatio || 1, 2);
    const [width, height] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });

    const half = Math.min(0.42 * w, (0.88 * h) / (2 * slope + gap)), deep = half * slope, whole = half * (2 * slope + gap);
    const across = Math.max(1, Math.floor(w / (2.5 * half))), glasses = []; // as many pairs as fit side by side
    for (let i = 0; i < across; i++) {
      const x = w / 2 + Math.round((((i + 0.5) / across - 0.5) * w) / pitch) * pitch + pitch / 2, turn = 0.025 * Math.sin(time * 0.5 + 2 * i);
      glasses.push({ x, y: (h - whole) / 2, turn, corners: [[0, deep], [-half, 0], [half, 0]] }, { x, y: (h + whole) / 2, turn: -turn, corners: [[0, -deep], [half, 0], [-half, 0]] });
    }

    const dx = Math.sin(angle * open), dy = Math.cos(angle * open), reach = Math.hypot(w, h), count = Math.ceil(reach / (2 * pitch));
    const [bare, inside, outside] = [new Path2D(), new Path2D(), new Path2D()];
    const line = (path, [ax, ay], [bx, by]) => { path.moveTo(ax, ay); path.lineTo(bx, by); };
    for (let k = -count; k <= count; k++) {
      const ray = trace(w / 2 + k * pitch * dy - dx * reach, h / 2 - k * pitch * dx - dy * reach, dx, dy, 1 + (n - 1) * open, glasses);
      line(bare, ray.path[0], ray.path[1]);
      for (let i = 1; i < Math.min(ray.inside.length, ray.lost); i++) {
        const [a, b] = [ray.path[i], ray.path[i + 1]];
        if (ray.inside[i] && Math.abs(b[0] - a[0]) > 0.3 * Math.abs(b[1] - a[1])) break; // went astray in the glass
        line(ray.inside[i] ? inside : outside, a, b);
      }
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = ground;
    context.fillRect(0, 0, w, h);
    const tone = shade(faint, ink, open); // in air the light is the straight lines of the page
    for (const [path, colour, share, cover] of [[bare, faint, THIN, 1], [outside, tone, 0.24, 0.72], [inside, tone, 0.5, 1]]) {
      Object.assign(context, { strokeStyle: colour, lineWidth: (THIN + (share - THIN) * open) * pitch, globalAlpha: 1 + (cover - 1) * open });
      context.stroke(path);
    }
    context.globalAlpha = 1;
  }

  return {
    draw,
    say: () => `light at ${((angle * 180) / Math.PI).toFixed(1)}°`,
    /** The figure for the notes: the fold between the two glasses. */
    shape({ width, height, band }) {
      const half = height / 2 - band, wide = Math.min(0.78, (0.8 * width) / height);
      return (px, py) => {
        const x = Math.abs((px - width / 2) / half), y = (py - height / 2) / half, tall = Math.abs(y);
        if (tall > 1) return -1;
        if (tall > 0.5) return x < wide * (2 * tall - 1) && !(y > 0 && x < 0.05) ? 1 : -1;
        return Math.min(Math.abs(x - 1.3 * wide * y), Math.abs(x + 1.3 * wide * y)) < 0.14 ? 2 : -1;
      };
    },
  };
}

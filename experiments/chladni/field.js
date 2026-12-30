// A square plate rings in modes (m, n). Grains hop about where it moves and
// settle where it does not. Plate coordinates run from 0 to 1.
const PI = Math.PI;

export const modes = [];
for (let n = 2; n <= 8; n++) for (let m = 1; m < n; m++) modes.push({ m, n, sign: (m + n) % 2 ? -1 : 1, hz: 22 * (m * m + n * n) });
modes.sort((a, b) => a.hz - b.hz || a.n - b.n);

export function amplitude({ m, n, sign }, x, y) {
  return Math.cos(n * PI * x) * Math.cos(m * PI * y) + sign * Math.cos(m * PI * x) * Math.cos(n * PI * y);
}

export function scatter(count, random = Math.random) {
  const grains = new Float32Array(count * 2);
  for (let i = 0; i < grains.length; i++) grains[i] = random();
  return grains;
}

const reflect = (v) => (v < 0 ? Math.min(-v, 1) : v > 1 ? Math.max(2 - v, 0) : v);

/** Moves every grain one step: a random hop as big as the local shaking, nudged downhill. */
export function shake(grains, mode, random = Math.random) {
  const { m, n, sign } = mode;
  const slide = 0.0016 / n;
  for (let i = 0; i < grains.length; i += 2) {
    const x = grains[i], y = grains[i + 1];
    const cnx = Math.cos(n * PI * x), cmx = Math.cos(m * PI * x), cny = Math.cos(n * PI * y), cmy = Math.cos(m * PI * y);
    const a = cnx * cmy + sign * cmx * cny;
    const dx = -(n * Math.sin(n * PI * x) * cmy + sign * m * Math.sin(m * PI * x) * cny);
    const dy = -(m * cnx * Math.sin(m * PI * y) + sign * n * cmx * Math.sin(n * PI * y));
    const hop = 0.011 * Math.abs(a);
    grains[i] = reflect(x - slide * a * dx + (random() - 0.5) * hop);
    grains[i + 1] = reflect(y - slide * a * dy + (random() - 0.5) * hop);
  }
}

/** Blows grains away from (x, y). */
export function knock(grains, x, y, reach, force, random = Math.random) {
  for (let i = 0; i < grains.length; i += 2) {
    const dx = grains[i] - x, dy = grains[i + 1] - y;
    const d = Math.hypot(dx, dy) || 1e-6;
    if (d > reach) continue;
    const push = (force * (1 - d / reach) * (0.4 + random())) / d;
    grains[i] = reflect(grains[i] + dx * push);
    grains[i + 1] = reflect(grains[i + 1] + dy * push);
  }
}

/**
 * Turns grains into how deep the sand lies on a grid of size by size bytes, y
 * down. Follows slowly, so single grains do not flicker. 32 is an even spread.
 */
export function weigh(grains, depth, size) {
  counts = counts?.length === depth.length ? counts.fill(0) : new Uint16Array(depth.length);
  for (let i = 0; i < grains.length; i += 2) {
    counts[Math.min(size - 1, (grains[i + 1] * size) | 0) * size + Math.min(size - 1, (grains[i] * size) | 0)]++;
  }
  const even = (32 * 2 * depth.length) / grains.length;
  for (let i = 0; i < depth.length; i++) {
    const step = (Math.min(255, counts[i] * even) - depth[i]) / 5;
    depth[i] += step > 0 ? Math.ceil(step) : Math.floor(step);
  }
}
let counts;

/**
 * How the sand lies across the middle `wide` by `tall` of the plate, in `parts` from left to right.
 * 0 is bare, 0.5 an even spread and 1 twice as much or more.
 */
export function spread(depth, size, parts, wide = 1, tall = 1) {
  const sums = new Float32Array(parts), cells = new Float32Array(parts);
  const [left, top] = [wide, tall].map((share) => Math.round((size * (1 - share)) / 2));
  for (let x = left; x < size - left; x++) {
    const part = Math.floor(((x - left) * parts) / (size - 2 * left));
    for (let y = top; y < size - top; y++) { sums[part] += depth[y * size + x]; cells[part]++; }
  }
  return Array.from(sums, (sum, i) => Math.min(1, sum / cells[i] / 64));
}

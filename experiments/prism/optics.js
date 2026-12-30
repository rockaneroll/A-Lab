// Flat optics: rays, straight edges and circles, Snell's law at every surface.

/** Refractive index of the glass. Stronger dispersion than real glass, so the colours part. */
export const index = (nm) => 1.38 + 36000 / (nm * nm);

/** Corner positions of a glass on the table. */
export function placed({ x, y, turn, corners }) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return corners.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}

/** Nearest surface ahead: { t, normal (unit, outward) } or null. */
export function hit(x, y, dx, dy, glasses) {
  let best = null;
  for (const glass of glasses) {
    if (glass.r) {
      const u = x - glass.x, v = y - glass.y;
      const b = u * dx + v * dy;
      const root = b * b - (u * u + v * v - glass.r * glass.r);
      if (root <= 0) continue;
      for (const t of [-b - Math.sqrt(root), -b + Math.sqrt(root)]) {
        if (t < 1e-4 || (best && t >= best.t)) continue;
        best = { t, normal: [(u + dx * t) / glass.r, (v + dy * t) / glass.r] };
      }
      continue;
    }
    const corners = placed(glass);
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % corners.length];
      const ex = bx - ax, ey = by - ay;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) return;
      const t = ((ax - x) * ey - (ay - y) * ex) / det;
      const s = ((ax - x) * dy - (ay - y) * dx) / det;
      if (t < 1e-4 || s < 0 || s > 1 || (best && t >= best.t)) return;
      const l = Math.hypot(ex, ey);
      best = { t, normal: [ey / l, -ex / l] };
    });
  }
  return best;
}

/** New direction at a surface; reflects when the angle is too steep to leave the glass. */
export function bend(dx, dy, [nx, ny], n) {
  let cos = -(dx * nx + dy * ny);
  const ratio = cos > 0 ? 1 / n : n;
  if (cos < 0) { nx = -nx; ny = -ny; cos = -cos; }
  const k = 1 - ratio * ratio * (1 - cos * cos);
  if (k < 0) return [dx + 2 * cos * nx, dy + 2 * cos * ny, "r"];
  const f = ratio * cos - Math.sqrt(k);
  return [ratio * dx + f * nx, ratio * dy + f * ny, "t"];
}

/**
 * Follows one ray through glass of index n. `inside[i]` says whether path[i] to path[i + 1]
 * runs in glass, and from path[lost] on the ray has been thrown back at least once.
 */
export function trace(x, y, dx, dy, n, glasses, far = 6000, most = 14) {
  const path = [[x, y]], inside = [false];
  let lost = Infinity;
  for (let i = 0; i < most; i++) {
    const surface = hit(x, y, dx, dy, glasses);
    if (!surface) break;
    x += dx * surface.t;
    y += dy * surface.t;
    path.push([x, y]);
    const next = bend(dx, dy, surface.normal, n);
    [dx, dy] = next;
    if (next[2] === "r") lost = Math.min(lost, path.length - 1);
    inside.push(inside.at(-1) !== (next[2] === "t"));
  }
  path.push([x + dx * far, y + dy * far]);
  return { path, inside, lost };
}

/**
 * How much light lands on each of `parts` equal stretches of a floor `width` long, given where the rays end.
 * `even` is how many rays an open sky sends to one: that is 0.5, and 1 is twice as many or more.
 */
export function landed(ends, parts, width, even) {
  const found = new Float32Array(parts);
  for (const x of ends) {
    const at = (x / width) * parts - 0.5, k = Math.floor(at);
    // A ray between two stretches is shared, so that a slow sweep of the light moves the notes slowly.
    if (found[k] !== undefined) found[k] += 1 - (at - k);
    if (found[k + 1] !== undefined) found[k + 1] += at - k;
  }
  return Array.from(found, (n) => Math.min(1, n / even / 2));
}

/**
 * What a prism does to light, done to sound: the glass spreads it, and where the light comes from decides which end of it
 * you are at. `slant` runs from -1, light from the far right, which leaves the lowest notes, to 1, from the far left,
 * which leaves the highest. At 0 all of it is there. Answers what player.filter() takes: cut, bite and low.
 */
export function band(slant) {
  const far = Math.max(0, Math.abs(slant) - 0.04) ** 0.8;
  return slant < 0 ? [1 - 0.74 * far, 0.45 * far, 0] : [1, 0.3 * far, far];
}

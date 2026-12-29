// Flat optics: rays, straight edges and circles, Snell's law at every surface.

/** Refractive index of the glass. Stronger dispersion than real glass, so the colours open up. */
export const index = (nm) => 1.38 + 36000 / (nm * nm);

export function polygon(sides, r) {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/** Corner positions of a glass on the table. */
export function placed({ x, y, turn, corners }) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return corners.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}

/** Nearest surface ahead: { t, normal (unit, outward), key } or null. */
export function hit(x, y, dx, dy, glasses) {
  let best = null;
  glasses.forEach((glass, g) => {
    if (glass.r) {
      const u = x - glass.x, v = y - glass.y;
      const b = u * dx + v * dy;
      const root = b * b - (u * u + v * v - glass.r * glass.r);
      if (root <= 0) return;
      for (const t of [-b - Math.sqrt(root), -b + Math.sqrt(root)]) {
        if (t < 1e-4 || (best && t >= best.t)) continue;
        best = { t, normal: [(u + dx * t) / glass.r, (v + dy * t) / glass.r], key: `${g}` };
      }
      return;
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
      best = { t, normal: [ey / l, -ex / l], key: `${g}.${i}` };
    });
  });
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

/** Follows one ray. `path` is its points, `route` names the surfaces it met. */
export function trace(x, y, dx, dy, nm, glasses, far = 6000, most = 14) {
  const path = [[x, y]];
  let route = "";
  const n = index(nm);
  for (let i = 0; i < most; i++) {
    const surface = hit(x, y, dx, dy, glasses);
    if (!surface) break;
    x += dx * surface.t;
    y += dy * surface.t;
    path.push([x, y]);
    const next = bend(dx, dy, surface.normal, n);
    [dx, dy] = next;
    route += `${surface.key}${next[2]} `;
  }
  path.push([x + dx * far, y + dy * far]);
  return { path, route };
}

const bump = (nm, centre, left, right) => Math.exp(-0.5 * ((nm - centre) / (nm < centre ? left : right)) ** 2);

/** Visible colours, each with linear RGB weights. Together they add up to white. */
export function spectrum(count) {
  const bands = Array.from({ length: count }, (_, i) => {
    const nm = 405 + (i / (count - 1)) * 275;
    return { nm, rgb: [bump(nm, 605, 34, 60) + 0.28 * bump(nm, 425, 18, 24), bump(nm, 540, 36, 34), bump(nm, 455, 26, 26)] };
  });
  const sums = [0, 1, 2].map((c) => bands.reduce((total, { rgb }) => total + rgb[c], 0));
  for (const { rgb } of bands) for (let c = 0; c < 3; c++) rgb[c] /= sums[c];
  return bands;
}

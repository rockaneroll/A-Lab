// Lines float on water as closed outlines, stored flat: [x0, y0, x1, y1, ...].
// Every move is a formula applied to every point, so nothing blurs, and lines
// thin where they are squeezed and swell where they are spread.

export function disc(x, y, r, count = 160) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    points.push(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  return points;
}

/** A new drop of radius r pushes older lines outwards and keeps their area. */
export function displace(points, x, y, r) {
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i] - x, dy = points[i + 1] - y;
    const k = Math.sqrt(1 + (r * r) / (dx * dx + dy * dy || 1e-6));
    points[i] = x + dx * k;
    points[i + 1] = y + dy * k;
  }
}

/** A stylus at (x, y) moves by (dx, dy) and carries nearby ink with it. */
export function drag(points, x, y, dx, dy, reach) {
  for (let i = 0; i < points.length; i += 2) {
    const u = points[i] - x, v = points[i + 1] - y;
    const w = Math.exp(-(u * u + v * v) / (2 * reach * reach));
    points[i] += dx * w;
    points[i + 1] += dy * w;
  }
}

/** A line hanging down the sheet, drawn as the thin outline around it. */
export function strand(x, width, top, bottom, step = 28) {
  const points = [], rows = Math.ceil((bottom - top) / step), y = (i) => top + ((bottom - top) * i) / rows;
  for (let i = 0; i <= rows; i++) points.push(x - width / 2, y(i));
  for (let i = rows; i >= 0; i--) points.push(x + width / 2, y(i));
  return points;
}

/** One stroke of a comb: teeth every `gap`, neighbours pulling opposite ways, up and down or `sideways`. */
export function comb(points, gap, pull, sideways = false) {
  const moves = sideways ? 0 : 1, along = 1 - moves;
  for (let i = 0; i < points.length; i += 2) points[i + moves] += pull * Math.cos((points[i + along] / gap) * Math.PI);
}

/** Adds points where an outline has been stretched, so curves stay curves. */
export function refine(points, longest, most = 3000) {
  const out = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], y = points[i + 1];
    const j = (i + 2) % points.length;
    out.push(x, y);
    const pieces = Math.min(8, Math.ceil(Math.hypot(points[j] - x, points[j + 1] - y) / longest));
    if (out.length / 2 + pieces + (points.length - i) / 2 > most) continue;
    for (let k = 1; k < pieces; k++) out.push(x + ((points[j] - x) * k) / pieces, y + ((points[j + 1] - y) * k) / pieces);
  }
  return out;
}

export function toSvg(sheet, width, height, water) {
  const paths = sheet.map(({ color, points }) => {
    let d = "M";
    for (let i = 0; i < points.length; i += 2) d += `${i ? "L" : ""}${points[i].toFixed(1)} ${points[i + 1].toFixed(1)}`;
    return `<path fill="${color}" d="${d}Z"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${water}"/>${paths.join("")}</svg>`;
}

/**
 * Adds to `sums` how much of each upright part of a sheet of width by height a filled outline covers,
 * times its weight. The parts are equal and run from left to right; 1 is all of a part.
 */
export function cover(points, sums, width, height, weight = 1) {
  const parts = sums.length, part = width / parts, last = points.length - 2, found = new Float64Array(parts);
  const inside = (y) => Math.min(height, Math.max(0, y)), which = (x) => Math.min(parts - 1, Math.max(0, Math.floor(x / part)));
  // The area under every edge, cut where the edge crosses into the next part. The way back takes away what lies below.
  for (let i = 0, ax = points[last], ay = points[last + 1]; i <= last; i += 2) {
    const bx = points[i], by = points[i + 1], left = Math.min(ax, bx), right = Math.max(ax, bx);
    if (left < right) for (let k = which(left); k <= which(right); k++) {
      const from = Math.max(left, k * part), to = Math.min(right, (k + 1) * part), y = (x) => inside(ay + ((by - ay) * (x - ax)) / (bx - ax));
      if (from < to) found[k] += (Math.sign(bx - ax) * (to - from) * (y(from) + y(to))) / 2;
    }
    [ax, ay] = [bx, by];
  }
  found.forEach((area, k) => { sums[k] += (weight * Math.abs(area)) / (part * height); });
}

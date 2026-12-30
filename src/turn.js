// How one page takes the place of another, in the time of two beats. Between the score and a piece the staves bend into
// the lines of the piece, from the row it has on the home page outwards, and on the way back the lines bend into staves.
// Between any other two a bar line runs across the window like the hand that reads the score, and the next page is
// written behind it: from the left on the way to a higher number, from the right on the way to a lower one.
import { SIXTEENTH } from "../experiments/waveless/score.js";
import { THIN, page, shade } from "./lines.js";
import { calm } from "./loop.js";
import { experiments } from "./site.js";

const LONG = 8000 * SIXTEENTH; // milliseconds
const BEND = 11, REACH = 14; // lines: how wide a line bends, and how far to either side of the bend it is drawn here

// The page that was opened first has the address of whatever lies on top of it. Its links still start from its own.
const place = (href) => new URL(href).pathname.replace(/index\.html$/, "");
const number = ({ baseURI }) => experiments.findIndex(({ slug }) => place(baseURI).endsWith(`/${slug}/`));

/** Where staves and lines meet, or null where the two pages do not lie side by side. */
function meeting(home, piece) {
  const sheet = home.querySelector("#sheet"), view = piece.querySelector(".window");
  const row = [...home.querySelectorAll("#specimens a")].find((link) => place(link.href) === place(piece.baseURI));
  if (!sheet?.dataset.bands || !view || !row || home.body.classList.contains("flat")) return null;
  const [s, w, { top, bottom }] = [sheet, view, row].map((element) => element.getBoundingClientRect());
  if (w.left > s.left || w.height < innerHeight - 1) return null;
  const space = s.height / sheet.dataset.bands / 8, half = 4 * space; // staves are alike above and below their middles
  const { pitch } = page(view), at = Math.round(((top + bottom) / 2 - s.top) / half);
  return { s, w, space, pitch, y: s.top + at * half, odd: (at * 4) % 8, middle: (w.left + w.right) / 2 };
}

/**
 * Moves from one document to the other. `top` is the frame that lies on the other page: the one that comes, or the one
 * that goes. Calls open() when the next page may begin, and done() at the end. Answers a function that ends it at once.
 */
export function turn({ from, to, top, open, done }) {
  if (calm()) { open(); done(); return null; }
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d"), begun = performance.now();
  const { ink, faint, ground } = page(), glow = Array.from({ length: 9 }, (_, i) => shade(faint, ink, Math.sin((Math.PI * i) / 8) ** 2)), away = to.querySelector("#sheet") ? from : to, comes = top.contentDocument === to;
  const met = meeting(away === to ? from : to, away), forth = number(to) > number(from);
  let opened = false, frame;
  canvas.id = "turn";
  document.body.append(canvas);

  /** The front of the lines is a wedge with its tip at x: inside it is the piece, outside of it the score. */
  function bend(t) {
    const { s, w, space, pitch, y, odd, middle } = met, share = away === to ? t : 1 - t, steep = space / pitch;
    const far = w.right - w.left + Math.max(y, innerHeight - y) / steep + BEND * pitch;
    const tip = middle + pitch * Math.round((w.left + far * share ** 1.4 - middle) / pitch), high = Math.max(0, (tip - w.left) * steep);
    const wedge = [[0, y - high], [w.left, y - high], [tip, y], [w.left, y + high], [0, y + high]];
    const around = [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight], [0, 0]];
    const points = top.contentDocument === away ? wedge : [...around, ...wedge, wedge[0], [0, 0]];
    top.style.clipPath = `polygon(evenodd, ${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;

    context.save();
    context.beginPath();
    context.rect(s.left, 0, innerWidth - s.left, innerHeight);
    context.clip();
    context.fillStyle = ground;
    context.beginPath();
    for (const [x, side] of [[tip + REACH * pitch, 1], [tip - REACH * pitch, -1]]) {
      const tall = (x - s.left) * steep, points = [[s.left, y - tall], [x, y], [s.left, y + tall]];
      if (tall > 0) for (const [i, [px, py]] of (side > 0 ? points : points.reverse()).entries()) i || side < 0 ? context.lineTo(px, py) : context.moveTo(px, py);
    }
    context.fill();
    context.lineWidth = Math.max(1, THIN * pitch);
    for (const side of [-1, 1]) {
      // A line is lit where it bends, and as faint as the rest of it at both ends.
      const lean = (REACH * pitch * space) / (pitch ** 2 + space ** 2), light = context.createLinearGradient(tip - lean * space, y - side * lean * pitch, tip + lean * space, y + side * lean * pitch);
      glow.forEach((tone, i) => light.addColorStop(i / (glow.length - 1), tone));
      context.strokeStyle = light;
      context.beginPath();
      for (let k = 1; tip - k * pitch > s.left - REACH * pitch; k++) {
        const x = tip - k * pitch, soft = Math.min(BEND, k), staff = [2, 3, 4, 5, 6].includes((odd + k) % 8);
        if (x > innerWidth) continue;
        const edge = y + side * k * space, inner = y + side * Math.max(0, k - REACH) * space;
        if (edge < s.top - BEND * space || edge > s.bottom + BEND * space) continue;
        if (staff) {
          context.moveTo(Math.min(s.right, x + REACH * pitch), edge);
          context.lineTo(Math.min(s.right, x + soft * pitch), edge);
          context.quadraticCurveTo(x, edge, x, edge - side * soft * space);
        } else context.moveTo(x, edge - side * 0.4 * soft * space);
        context.lineTo(x, inner);
      }
      context.stroke();
    }
    context.restore();
  }

  function sweep(t) {
    const x = innerWidth * (forth ? t : 1 - t), [left, right] = forth === comes ? [0, innerWidth - x] : [x, 0];
    top.style.clipPath = `inset(0 ${right}px 0 ${left}px)`;
    context.fillStyle = ink;
    context.fillRect(x - 1.5, 0, 3, innerHeight);
  }

  function end() {
    cancelAnimationFrame(frame);
    canvas.remove();
    top.style.clipPath = "";
    if (!opened) open();
    done();
  }
  function draw() {
    const t = (performance.now() - begun) / LONG, ratio = Math.min(devicePixelRatio || 1, 2);
    if (t >= 1) return end();
    if (!opened && (!met || t > 0.5)) { opened = true; open(); }
    const [width, height] = [innerWidth, innerHeight].map((size) => Math.round(size * ratio));
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, innerWidth, innerHeight);
    met ? bend(t) : sweep(t);
    frame = requestAnimationFrame(draw);
  }
  draw();
  return end;
}

// Prints a sheet as a poster: the letter with its melody standing still, what a hand has written on it, and its name.
// The same drawing hangs on the wall of the page and is saved, only larger. It is laid out on paper of the A sizes.
import { ARC, BAR, CROSS, DOT, HEAD, SQUARE, STEM, lay, marks, paper, write } from "./engrave.js";
import { letter, span } from "./figures.js";
import { melody, title } from "./gene.js";
import { written } from "./hand.js";

export const RATIO = Math.SQRT2; // height to width
const FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const WIDTH = 744, EDGE = 40, HEIGHT = WIDTH * RATIO, WIDE = WIDTH - 2 * EDGE; // the measures below are in these pixels

/** Draws a list of marks on a 2D canvas, in the shapes ink.js gives them. */
export function paint(context, { data, count }, faint, ink) {
  for (let i = 0; i < count; i++) {
    const [x0, y0, x1, y1, kind, w, tone] = data.subarray(i * 7, i * 7 + 7), draw = (...points) => { points.forEach(([x, y], k) => context[k ? "lineTo" : "moveTo"](x, y)); context.fill(); };
    context.globalAlpha = Math.abs(tone);
    context.fillStyle = context.strokeStyle = tone < 0 ? faint : ink;
    context.beginPath();
    if (kind === BAR) draw([x0, y0 - w / 2], [x1, y1 - w / 2], [x1, y1 + w / 2], [x0, y0 + w / 2]);
    else if (kind === STEM) context.fillRect(x0 - w / 2, y0, w, y1 - y0);
    else if (kind === SQUARE) context.fillRect(x0 - x1, y0 - y1, 2 * x1, 2 * y1);
    else if (kind === HEAD) { context.ellipse(x0, y0, x1, y1, -0.38, 0, 2 * Math.PI); context.fill(); }
    else if (kind === DOT) { context.arc(x0, y0, x1, 0, 2 * Math.PI); context.fill(); }
    else if (kind === ARC) { context.lineWidth = 1.4; context.moveTo(x0, y0); context.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 2 * w, x1, y1); context.stroke(); }
    else if (kind === CROSS) for (const side of [-1, 1]) {
      const long = Math.hypot(x1, y1), [ax, ay] = [(0.2 * y1 * y1) / long, (0.2 * y1 * x1) / long];
      context.beginPath();
      draw([x0 - x1 - ax, y0 - side * y1 + side * ay], [x0 - x1 + ax, y0 - side * y1 - side * ay], [x0 + x1 + ax, y0 + side * y1 - side * ay], [x0 + x1 - ax, y0 + side * y1 + side * ay]);
    }
  }
  context.globalAlpha = 1;
}

/** Sets a line of small type. */
function set(context, text, x, y, weight) {
  context.font = `${weight} 14px ${FONT}`;
  context.fillText(text, x, y);
}
/** Sets a title from edge to edge, its letters as close together as those of the page. */
function head(context, text, x, y, wide) {
  context.font = `640 100px ${FONT}`;
  const size = (sign) => context.measureText(sign), signs = [...text], places = [size(signs[0]).actualBoundingBoxLeft];
  signs.forEach((sign, i) => places.push(places[i] + size(sign + (signs[i + 1] ?? "")).width - size(signs[i + 1] ?? "").width - 5));
  const scale = wide / (places.at(-2) + size(signs.at(-1)).actualBoundingBoxRight);
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  signs.forEach((sign, i) => context.fillText(sign, places[i], 0));
  context.restore();
}

/** Where the letter stands on the poster, in shares of its width: the middle, the foot, and the width of a column. */
export function stand(gene, bands) {
  const { left, top, column, band, columns } = field(gene, bands);
  return { middle: (left + (columns * column) / 2) / WIDTH, foot: (top + (bands - 1) * band) / WIDTH, column: column / WIDTH };
}
function field(gene, bands) {
  const top = 104, height = HEIGHT - top - 220, columns = span(bands - 2, gene) + 4;
  return { left: EDGE, top, width: WIDE, height, columns, bands, column: WIDE / columns, band: height / bands };
}

/** The whole poster on a canvas so many pixels wide. `notes` are four short texts of two lines each, one over every bar. */
export function print(canvas, wide, { gene, hand, bands, notes, address }, { ground, faint, quiet, ink }) {
  const context = canvas.getContext("2d"), scale = wide / WIDTH, grid = field(gene, bands), space = grid.band / 8;
  Object.assign(canvas, { width: wide, height: Math.round(wide * RATIO) });
  context.scale(scale, scale);
  context.fillStyle = ground;
  context.fillRect(0, 0, WIDTH, HEIGHT + 1);

  const list = marks(), cells = lay(grid, letter(grid, gene)), mine = written(hand, cells, grid), song = melody(gene);
  paper(list, grid);
  for (let i = 0; i < cells.length; i++) if (cells[i] && cells[i] !== cells[i - 1]) {
    const r = Math.floor(i / grid.columns), long = cells.filter((group) => group === cells[i]).length;
    write(list, mine.get(i) ?? "beamed", Array.from({ length: long }, (_, k) => ({ x: ((i % grid.columns) + k + 0.5) * grid.column, rise: song((i % grid.columns) + k, r), lit: 0 })), {
      y0: r * grid.band, y1: (r + 1) * grid.band, space, column: grid.column, beams: gene.beams,
    });
  }
  context.save();
  context.translate(grid.left, grid.top);
  paint(context, list, faint, ink);
  context.restore();

  notes.forEach(([name, text], i) => {
    const x = EDGE + (i * WIDE) / 4 + (i ? 10 : 0);
    context.fillStyle = ink;
    set(context, name, x, EDGE + 11, 560);
    context.fillStyle = quiet;
    set(context, text, x, EDGE + 31, 450);
  });
  context.fillStyle = ink;
  head(context, title(gene.mix), EDGE, HEIGHT - EDGE - 44, WIDE);
  context.fillStyle = quiet;
  set(context, address, EDGE, HEIGHT - EDGE, 450);
}

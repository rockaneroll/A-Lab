// The staves of an instrument panel: what a piece is set to and what it measures, written in the notes of the home page.
import { BAR, marks, STEM, write } from "./home/engrave.js";
import { ink } from "./home/ink.js";

const THUMB = 24; // width of a slider's thumb in panel.css, so that a note lies under it
const LINE = -0.9; // the staff's own lines, as a share of the faint blue

/** Where the note at `i`, of `columns` across the staff, stands. A slider from 0 to columns - 1 points there too. */
export const place = (i, columns, width) => THUMB / 2 + (i * (width - THUMB)) / (columns - 1);

/**
 * Writes groups of notes on one staff. A group is { from, notes, way, beams, tone }: its first column, then a note
 * { rise, lit } or null for every column, and how it is written. `at` is the column a slider points at.
 */
export function compose(list, { width, height, columns }, groups, at = null) {
  const space = height / 8, column = (width - THUMB) / (columns - 1), middle = height / 2;
  list.clear();
  for (let i = -2; i <= 2; i++) list.put(BAR, 0, middle + i * space, width, middle + i * space, 1, LINE);
  for (const x of [0.5, width - 0.5]) list.put(STEM, x, middle - 2 * space, 0, middle + 2 * space, 1, LINE);
  if (at !== null) list.put(STEM, place(at, columns, width), 0, 0, height, 1, 1);
  for (const { from, notes, way = "beamed", beams = 1, tone = 1 } of groups) {
    const heads = notes.flatMap((note, i) => (note ? [{ lit: 0, ...note, x: place(from + i, columns, width) }] : []));
    if (heads.length) write(list, way, heads, { y0: 0, y1: height, space, column, beams, tone });
  }
}

/** Notes in fours, which is how a scale and a measured row are beamed. */
export const fours = (notes, more = () => ({})) => Array.from({ length: Math.ceil(notes.length / 4) }, (_, k) => ({ from: 4 * k, notes: notes.slice(4 * k, 4 * k + 4), ...more(k) }));

/** Returns a function that writes groups on the canvas. Without WebGL2 it does nothing. */
export function staff(canvas, columns) {
  const list = marks(1000), draw = ink(canvas);
  return (groups, at) => {
    if (!draw || !canvas.clientWidth) return;
    compose(list, { width: canvas.clientWidth, height: canvas.clientHeight, columns }, groups, at);
    draw(list);
  };
}

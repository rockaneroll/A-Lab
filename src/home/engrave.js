// Writes shapes in notes. The page is a grid of cells, one note wide and one
// band high. A cell holds a whole note or nothing, so every edge comes out clean.
// Plain geometry only: it can be drawn anywhere and tested without a page.

// Kinds of mark. A mark is x0, y0, x1, y1, kind, width, tone. Tone runs from 0,
// the ground, to 1, the ink; below 0 it is that share of the faint blue.
export const BAR = 0;
export const STEM = 1;
export const HEAD = 2;
export const SQUARE = 3;
export const CROSS = 4;
export const ARC = 5;
export const DOT = 6;
const PRINT = -0.9; // the tone of everything printed on the paper before the notes

export function marks(most = 24000) {
  const data = new Float32Array(most * 7);
  const list = {
    data, count: 0,
    clear() { list.count = 0; },
    put(kind, x0, y0, x1, y1, width, tone) {
      if (list.count === most) return;
      const i = list.count++ * 7;
      data[i] = x0; data[i + 1] = y0; data[i + 2] = x1; data[i + 3] = y1; data[i + 4] = kind; data[i + 5] = width; data[i + 6] = tone;
    },
  };
  return list;
}

/**
 * Prints the paper: five lines to every staff, and the bar lines through all of them. The first `head` staves are left
 * out, where a title stands. `drawn(from)` is how far a line has come, 0 to 1, that begins so far down or across.
 */
export function paper({ put }, { width, bands, band, head = 0 }, drawn = () => 1) {
  const space = band / 8, top = head * band + 2 * space, tall = (bands - 0.25) * band - top;
  for (let r = head; r < bands; r++) for (let i = -2; i < 3; i++) put(BAR, 0, (r + 0.5) * band + i * space, width * drawn(r / bands), (r + 0.5) * band + i * space, 1, PRINT);
  for (const [x, w] of [[0.5, 1], [width / 4, 1], [width / 2, 1], [(3 * width) / 4, 1], [width - 1.5 * space, 1], [width - 0.35 * space, 0.7 * space]]) put(STEM, x, top, 0, top + tall * drawn(x / width), w, PRINT);
}

/**
 * Fills the grid. `figure(column, band)` names the part of the shape in a cell, or -1.
 * Neighbours are beamed in fours. No note stands alone: a fifth joins the four, and one with no neighbour is left out.
 * Each cell is null or the group it belongs to: { limb, from }, its part and its first column.
 */
export function lay({ columns, bands }, figure) {
  const cells = Array(columns * bands).fill(null);
  for (let r = 0; r < bands; r++) for (let c = 0; c < columns; c++) {
    if (figure(c, r) < 0) continue;
    let end = c + 1;
    while (end < columns && figure(end, r) >= 0) end++;
    if (end === c + 1) continue;
    while (c < end) {
      const left = end - c, next = c + (left === 5 ? 5 : Math.min(4, left));
      cells.fill({ limb: figure(c, r), from: c }, r * columns + c, r * columns + next);
      c = next;
    }
  }
  return cells;
}

/**
 * The ways of writing one group. Each gets the marks, the notes and the measures of the staff:
 * `top` and `foot` are its edges, `lie(note)` is where a head is, `space` the distance between two lines.
 */
const notations = {
  beamed: (list, notes, m) => stemmed(HEAD, list, notes, m),
  struck: (list, notes, m) => stemmed(CROSS, list, notes, m),
  chant({ put }, notes, { lie, rx, ry, stem, tone }) {
    notes.forEach((note, i) => {
      const y = lie(note), last = i ? lie(notes[i - 1]) : y;
      put(SQUARE, note.x, y, rx, ry * 1.1, 0, tone);
      if (i) put(STEM, (note.x + notes[i - 1].x) / 2, Math.min(y, last), 0, Math.max(y, last) + stem, stem, tone);
    });
  },
  roll({ put }, notes, { top, foot, ry, space, column, thick, tone }) {
    for (const { x, rise } of notes) for (let y = top + ry, k = Math.round(rise * 9); y < foot; y += space, k++) {
      if (k % 3 !== 1) put(BAR, x - column / 2, y, x + column / 2, y, thick, tone);
    }
  },
  cluster({ put }, notes, { top, foot, space, column, load, tone }) {
    const free = 0.3 * (foot - top), wide = Math.min(space * 0.85, column * 0.56) * (1 + 0.2 * load);
    for (const { x, rise } of notes) put(STEM, x, top + free * (1 - rise), 0, foot - free * rise, wide, tone);
  },
  slur({ put }, notes, { top, foot, space, column, tone }) {
    const bow = Math.min(space * 2.2, (foot - top) * 0.4), left = notes[0].x - column / 2, right = notes.at(-1).x + column / 2;
    for (let y = foot; y - bow > top - 0.01; y -= space) put(ARC, left, y, right, y, -bow, tone);
  },
  dots({ put }, notes, { top, foot, lie, ry, space, column, tone }) {
    const most = Math.min(0.5 * space, 0.46 * column);
    for (const note of notes) for (let y = top + ry; y < foot; y += space) {
      put(DOT, note.x, y, most * (0.675 + 0.325 * Math.cos((0.8 * (y - lie(note))) / space)), 0, 0, tone);
    }
  },
};

/** Heads on stems under beams. At rest the beams lie level; as the notes rise they lean with them. */
function stemmed(head, { put }, notes, { top, foot, lie, rx, ry, space, stem, thick, beams, tone }) {
  const [a, b] = [notes[0], notes.at(-1)], step = 0.86 * space, side = rx - 0.07 * space, deep = thick + (beams - 1) * step;
  const slack = 0.27 * (foot - top - deep - 3 * space) * Math.min(1, 4 * Math.max(a.rise, b.rise));
  const [from, to] = [top + slack * (1 - a.rise), top + slack * (1 - b.rise)];
  const beam = (x) => (a === b ? from : from + ((to - from) * (x - a.x)) / (b.x - a.x));
  for (const note of notes) {
    const y = beam(note.x), at = Math.max(y + deep + ry + 0.5 * space, lie(note)), big = 1 + 0.7 * note.lit;
    put(head, note.x, at, rx * big, ry * big, 0, tone);
    put(STEM, note.x + side, y, 0, at, stem, tone);
  }
  const left = a.x + side - stem / 2, right = (a === b ? a.x + 0.9 * space : b.x) + side + stem / 2;
  for (let k = 0; k < beams; k++) put(BAR, left, from + thick / 2 + k * step, right, to + thick / 2 + k * step, thick, tone);
}

/** Their names. The first is how the notes rest. */
export const ways = Object.keys(notations);

/**
 * Writes one group of notes, { x, rise, lit }, on the staff between y0 and y1. `rise` is 0 at rest, when every
 * head lies on the same line, and up to 1 as a note is lifted; `load` makes the beams heavier.
 */
export function write(list, way, notes, { y0, y1, space, column, beams, tone = 1, load = 0 }) {
  const pad = 0.55 * space, top = y0 + pad, foot = y1 - pad, ry = 0.56 * space;
  notations[way](list, notes, {
    top, foot, ry, rx: Math.min(0.75 * space, 0.48 * column), stem: 0.2 * space, thick: space * (0.56 + 0.2 * load),
    lie: ({ rise }) => foot - ry - rise * (foot - top - 2 * ry), space, column, beams, tone, load,
  });
}

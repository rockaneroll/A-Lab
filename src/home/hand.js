// What a hand has written on a sheet, and the address that holds it. Every group rewritten is one entry: how far down
// the letter it stands, how far along its staff, and in which notation. No entry knows of columns or pixels, so a sheet
// written on a phone can be read on a wall.
import { ways } from "./engrave.js";

const ROWS = 64, STEPS = 512; // with the notation 18 bits, three letters of an address
const MOST = 400; // entries, more than any letter has groups, in an address that can still be sent
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The staves of a page that have notes, from the top: [staff, first column, last column]. */
export const staves = (cells, { columns, bands }) => Array.from({ length: bands }, (_, r) => {
  const row = cells.slice(r * columns, (r + 1) * columns);
  return [r, row.findIndex(Boolean), row.findLastIndex(Boolean)];
}).filter(([, first]) => first >= 0);

/** The cell in which the group begins that an entry stands for. Where a page has other notes, that is the nearest one. */
function seat({ row, along }, cells, { columns }, rows) {
  const [r, first, last] = rows[Math.floor(((row + 0.5) / ROWS) * rows.length)];
  const c = first + Math.floor(((along + 0.5) / STEPS) * (last - first + 1));
  for (let d = 0; ; d++) for (const at of [c - d, c + d]) if (at >= first && at <= last && cells[r * columns + at]) return r * columns + cells[r * columns + at].from;
}

/** Every group of the page that a hand has written, by the cell it begins in, with its notation. */
export function written(hand, cells, grid) {
  const rows = staves(cells, grid);
  return new Map(rows.length ? hand.map((entry) => [seat(entry, cells, grid, rows), entry.way]) : []);
}

/** The hand after the group that begins in cell `at` has been written another way, or with no way been put back. */
export function rewrite(hand, cells, grid, at, way) {
  const rows = staves(cells, grid), r = Math.floor(at / grid.columns), k = rows.findIndex(([staff]) => staff === r), [, first, last] = rows[k];
  const rest = hand.filter((entry) => seat(entry, cells, grid, rows) !== at);
  if (!way) return rest;
  const wide = cells.filter((group) => group === cells[at]).length, along = (at % grid.columns) + wide / 2 - first;
  return [...rest, { row: Math.floor(((k + 0.5) / rows.length) * ROWS), along: Math.floor((along / (last - first + 1)) * STEPS), way }].slice(-MOST);
}

/** The end of an address: the number of the sheet, and what a hand has written on it. */
export const address = ({ name }, hand = []) => `#${name}${hand.length ? "-" : ""}${hand.map(({ row, along, way }) => {
  const bits = (row << 12) | (along << 3) | ways.indexOf(way);
  return LETTERS[bits >> 12] + LETTERS[(bits >> 6) & 63] + LETTERS[bits & 63];
}).join("")}`;

/** The sheet an address asks for, { seed, hand }, or null when it asks for none. */
export function asked(hash) {
  const [, name, text = ""] = hash.match(/^#([0-9a-f]{4})(?:-((?:[\w-]{3})+))?$/i) ?? [];
  if (!name) return null;
  const hand = (text.match(/.../g) ?? []).map((three) => {
    const bits = [...three].reduce((sum, letter) => sum * 64 + LETTERS.indexOf(letter), 0);
    return { row: bits >> 12, along: (bits >> 3) & 511, way: ways[bits & 7] };
  });
  return { seed: parseInt(name, 16), hand: hand.filter(({ way }) => way && way !== ways[0]).slice(-MOST) };
}

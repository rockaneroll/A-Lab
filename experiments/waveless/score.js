import { passages, supply } from "./text.js";

// House time: 120 beats a minute, so a sixteenth is an eighth of a second.
export const BEAT = 0.5;
export const BAR = 2;
/** A passage takes sixteen bars: four to gather, nine to hold, three to let go. */
export const PHRASE = 32;
export const STRIKE = 8;
export const LOOSE = 26;
/** Twelve passages, then eight bars in which the letters rain back in. */
export const RAIN = passages.length * PHRASE;
export const ROUND = RAIN + 16;

const RISE = 1.2, FALL = 1.25; // ten sixteenths, so what leaves on the grid lands on it

/** When sixteenth number n sounds. Every second one leans back: that is the swing. */
export const step = (n) => n * 0.125 + (n % 2 ? 0.02 : 0);

export function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spreads `hits` over `steps` as evenly as whole steps allow, which is how most dance rhythms are built. */
export const spread = (hits, steps) => Array.from({ length: hits }, (_, i) => Math.floor((i * steps) / hits));

/** Sets a text on the grid, one letter to a cell, words never broken. */
export function wrap(text, columns) {
  let row = 0, column = 0;
  const words = text.toUpperCase().split(" ").map((word) => {
    const letters = word.match(/[A-Z]/g);
    if (column && column + letters.length > columns) { row++; column = 0; }
    const at = { row, column, letters, mark: word.slice(letters.length) };
    column += letters.length + 1;
    return at;
  });
  return { words, rows: row + 1 };
}

const pan = (column, columns) => 1.2 * (column / (columns - 1)) - 0.6;

/** Letters for a new round, falling in from above on the sixteenths. */
export function rain(columns, seed) {
  const toss = dice(seed), height = Array(columns).fill(0);
  const letters = Object.entries(supply(0))
    .flatMap(([char, n]) => Array(n).fill(char))
    .map((char) => ({ char, order: toss() }))
    .sort((a, b) => a.order - b.order);
  const steps = spread(letters.length, 104);
  return letters.map(({ char }, i) => {
    const a = (toss() * columns) | 0, b = (toss() * columns) | 0;
    const column = height[a] <= height[b] ? a : b;
    return { char, rest: { column, layer: height[column]++ }, lands: step(16 + steps[i]) };
  });
}

/**
 * One passage, for the eye and the ear alike, starting from the heap the last
 * one left. Letters rise a word at a time on the beat, hold their cell while the
 * filter closes, then drop back, or through the floor if no later passage needs them.
 */
export function compose(k, columns, heap, seed) {
  const { source, text } = passages[k];
  const { words, rows } = wrap(text, columns);
  const stays = { ...supply(k + 1) }, toss = dice(seed);
  const letters = heap.map(({ char, rest }) => ({ char, heap: rest }));
  const landing = spread(words.length, 52);

  const drops = [], marks = [];
  words.forEach((word, i) => {
    const lands = step(11 + landing[i]);
    word.letters.forEach((char, j) => {
      const column = word.column + j;
      const cost = (l) => Math.abs(l.heap.column - column) - l.heap.layer;
      const letter = letters
        .filter((l) => l.char === char && !l.cell)
        .reduce((best, l) => (cost(l) < cost(best) ? l : best));
      Object.assign(letter, { cell: { column, row: word.row }, lands, dries: 0.86 + 0.14 * toss() });
      letter.leaves = step(208 + Math.floor(toss() * 34));
    });
    if (word.mark) marks.push({ char: word.mark, column: word.column + word.letters.length - 1, row: word.row });
    drops.push({ at: lands, char: word.letters[0], size: word.letters.length, pan: pan(word.column, columns) });
  });

  // Letters left behind settle first, then the others come down on top of them.
  const top = Array(columns).fill(0);
  for (const letter of letters.filter((l) => !l.cell).sort((a, b) => a.heap.layer - b.heap.layer)) {
    letter.rest = { column: letter.heap.column, layer: top[letter.heap.column]++ };
    stays[letter.char]--;
  }
  const clicks = new Map();
  for (const letter of letters.filter((l) => l.cell).sort((a, b) => a.leaves - b.leaves)) {
    const { column } = letter.cell;
    if (stays[letter.char] > 0) {
      stays[letter.char]--;
      letter.rest = { column, layer: top[column]++ };
    } else clicks.set((letter.leaves + FALL).toFixed(3), { at: letter.leaves + FALL, pan: pan(column, columns) });
  }
  return { k, source, text, rows, letters, marks, drops, clicks: [...clicks.values()] };
}

/** A whole round: twelve passages, each starting from the heap before it, and the rain that follows. */
export function round(columns, number) {
  let heap = rain(columns, number * 100);
  const first = heap;
  const phrases = passages.map((_, k) => {
    const phrase = compose(k, columns, heap, number * 100 + k + 1);
    heap = phrase.letters.filter((l) => l.rest);
    return phrase;
  });
  return { columns, phrases, first, next: rain(columns, (number + 1) * 100) };
}

const ease = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

/** How far open everything is, 0 to 1: the filters listen to this and so does the ink. */
export function open(t) {
  if (t < STRIKE) return 0.08 + 0.52 * ease(t / STRIKE) ** 2;
  return Math.max(0.05, 1 - 0.95 * ((t - STRIKE) / (LOOSE - STRIKE)));
}

/** How wet a letter is, 1 to 0, `t` seconds into its passage. */
export function wet(letter, t) {
  if (!letter.cell || t < letter.lands - RISE) return 0;
  if (t < STRIKE) return 0.4 * ease((t - letter.lands + RISE) / RISE);
  const struck = 0.4 + 0.6 * ease((t - STRIKE) / 0.05);
  const left = 1 - ((t - STRIKE) / (LOOSE - STRIKE)) ** 1.6 * letter.dries;
  return Math.min(struck, Math.max(0, left)) * (1 - ease((t - letter.leaves) / FALL));
}

/**
 * Where a letter is. `view` turns cells and heap layers into pixels. Letters move
 * only up, down and across; when `view.still` is set they change place in one step.
 */
export function place({ heap, cell, rest, lands, leaves }, t, view) {
  const go = view.still ? (x) => (x < 0.5 ? 0 : 1) : ease;
  if (!heap) { // rain
    const u = Math.min(1, Math.max(0, (t - lands + FALL) / FALL)), y = view.layer(rest.layer);
    return { x: view.column(rest.column), y: view.sky + (y - view.sky) * (view.still ? go(u) : u * u) };
  }
  const heapY = view.layer(heap.layer);
  if (!cell) return { x: view.column(heap.column), y: heapY + (view.layer(rest.layer) - heapY) * go((t - 6) / 1.5) };
  const x = view.column(cell.column), y = view.row(cell.row);
  if (t < leaves) {
    const u = (t - lands + RISE) / RISE, from = view.column(heap.column);
    return { x: from + (x - from) * go((u - 0.62) / 0.38), y: heapY + (y - heapY) * go(u / 0.62) };
  }
  const u = Math.min(1, (t - leaves) / FALL);
  return { x, y: y + ((rest ? view.layer(rest.layer) : view.floor) - y) * (view.still ? go(u) : u * u) };
}

// The patterns, sixteen steps to a bar. Notes are semitones from the root of A minor; null rests.
export const roots = [0, 0, 5, -5];
export const chords = [[3, 10], [3, 6, 11]];
export const bass = [null, null, 0, null, null, 0, null, null, 0, null, 10, null, null, 0, null, 12];
/** Two bars for a small resonant bass: [note, accent, slide into the next]. */
export const line = [
  [0], [12, 1], null, [0, 0, 1], [3], null, [0, 1], [10, 0, 1], [12], null, [0], [-2, 1], [0, 0, 1], [7, 1], null, [5],
  [0], [0], [12, 1, 1], [15], null, [0], [7, 1], null, [0, 0, 1], [3, 1], [0], null, [10, 1, 1], [12], [-2], [0, 1],
];

/** The same letter always sings the same note: two octaves of A minor pentatonic, ten letters to the lap. */
export const tune = (char) => {
  const i = (char.charCodeAt(0) - 65) % 10;
  return 24 + [0, 3, 5, 7, 10][i % 5] + 12 * Math.floor(i / 5);
};

const names = (text) => new Set(text.split(" "));
const FULL = names("kick hat clap ride bass chord line");
const WARM = names("kick hat clap ride bass chord");
/** The fuller the page, the fuller the band: while a passage gathers, then once it holds. */
const band = [
  [names("kick hat chord"), FULL], [WARM, FULL], [FULL, FULL], [FULL, FULL], [WARM, FULL], [names("hat chord line"), FULL],
  [FULL, FULL], [names("kick hat bass"), WARM], [WARM, FULL], [names("kick hat clap bass chord"), FULL],
  [names("kick hat bass"), names("kick hat bass chord")], [names("kick hat chord"), names("kick hat chord")],
];
const REST = names("kick hat"), RETURN = names("kick hat bass");

/** Is this player in, `t` seconds into the round? The kick steps back for two beats before each passage lands. */
export function plays(name, t) {
  if (t >= RAIN) return (t < RAIN + 8 ? REST : RETURN).has(name);
  const k = Math.floor(t / PHRASE), into = t - k * PHRASE;
  if (name === "kick" && into >= STRIKE - 2 * BEAT && into < STRIKE) return false;
  return band[k][into < STRIKE ? 0 : 1].has(name);
}

/** Each pitch of the line belongs to one consonant, the commonest pitch to the commonest letter. */
const owners = { 0: "T", 12: "S", 3: "N", 10: "R", 7: "W", 5: "PV", "-2": "Y", 15: "QXZ" };

/**
 * How brightly each letter answers the band at second `t`, 0 to 1. Chords own the
 * vowels, the bass owns B to M, and the line, or the open hat when there is no line, owns the rest.
 * `hop` is how high the kick has thrown whatever lies loose.
 */
export function lights(t, lined) {
  let n = Math.floor(t / 0.125);
  if (step(n) > t) n--;
  // Seconds since this player last sounded, if it did within a bar.
  const since = (name, hit) => {
    for (let m = n; m > n - 16 && m >= 0; m--) if (hit(m % 16, m) && plays(name, m * 0.125)) return t - step(m);
    return Infinity;
  };
  const glow = (name, hit) => Math.exp(-since(name, hit) / 0.14);
  const low = glow("bass", (s) => bass[s] !== null), vowel = glow("chord", (s, m) => chords[(m >> 4) % 2].includes(s));
  const open = lined && plays("line", t) ? null : glow("ride", (s) => s % 4 === 2);
  const thrown = Math.min(1, since("kick", (s) => s % 4 === 0) / 0.32);
  const lit = { hop: 4 * thrown * (1 - thrown) };
  for (const char of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    lit[char] = "AEIOU".includes(char) ? vowel : char < "N" ? low
      : (open ?? glow("line", (_, m) => line[m % 32] && owners[line[m % 32][0]].includes(char)));
  }
  return lit;
}

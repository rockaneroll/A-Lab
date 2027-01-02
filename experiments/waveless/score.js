import { dice } from "./dice.js";
import { strike, take } from "./takes.js";
import { passages, supply } from "./text.js";

/** The page counts in seconds at 174 beats a minute. A band that goes slower takes longer over them, and the page with it. */
export const SIXTEENTH = 0.08625;
export const BAR = 16 * SIXTEENTH;
/** A passage takes 24 bars: eight to gather, twelve to hold, four to let go. */
export const PHRASE = 24 * BAR;
export const STRIKE = 8 * BAR;
export const LOOSE = 20 * BAR;
/** Twelve passages, then eight bars in which the letters rain back in. */
export const RAIN = passages.length * PHRASE;
export const ROUND = RAIN + 8 * BAR;

const RISE = 1.2, FALL = 14 * SIXTEENTH; // whole sixteenths, so what leaves on the grid lands on it

/** When sixteenth number n sounds. Every second one leans back, in some bands further than in others: that is the swing. */
export const step = (n, mix = "deep") => (n + (n % 2 ? take(mix).late : 0)) * SIXTEENTH;
/** The number of the sixteenth that second t falls in. */
export const count = (t) => Math.floor(t / SIXTEENTH + 1e-6);

/** Spreads `hits` over `steps` as evenly as whole steps allow, which is how most dance rhythms are built. */
export const spread = (hits, steps) => Array.from({ length: hits }, (_, i) => Math.floor((i * steps) / hits));

/** Sets a text on the grid like an inscription: one letter to a cell, no marks, words never broken. */
export function wrap(text, columns) {
  let row = 0, column = 0;
  const words = text.toUpperCase().split(" ").map((word) => {
    const letters = word.match(/[A-Z]/g);
    if (column && column + letters.length > columns) { row++; column = 0; }
    const at = { row, column, letters };
    column += letters.length + 1;
    return at;
  });
  return { words, rows: row + 1 };
}

/**
 * The eight ways a text can stand, each a list of cells, one for every letter in reading order. The first is
 * home, as wrap() sets it. In four of them the last row is filled first, so that words change rows as well.
 */
export function stances(text, columns, toss) {
  const rows = (last) => {
    const { words, rows } = wrap(last ? text.split(" ").reverse().join(" ") : text, columns);
    const lines = Array.from({ length: rows }, () => []);
    for (const { row, letters } of words) last ? lines[rows - 1 - row].unshift(letters.length) : lines[row].push(letters.length);
    return lines;
  };
  /** `at` gets the cells a row leaves free, its words and its cells in use, and says where it starts and what is added after a word or a letter. */
  const set = (lines, at) => lines.flatMap((sizes, row) => {
    const used = sizes.reduce((a, b) => a + b, sizes.length - 1);
    const { start = 0, word = 0, letter = 0 } = at(columns - used, sizes.length, used);
    let column = start;
    return sizes.flatMap((size) => {
      const cells = Array.from({ length: size }, (_, i) => ({ row, column: column + i * (1 + letter) }));
      column += (size + 1) * (1 + letter) + word;
      return cells;
    });
  });
  const down = rows(false), up = rows(true);
  return [
    set(down, () => ({})),
    set(down, (free) => ({ start: free / 2 })),
    set(up, (free) => ({ start: free })),
    set(down, (free, words) => ({ word: free / Math.max(1, words - 1) })),
    set(up, (free, _, used) => ({ letter: free / Math.max(1, used - 1) })),
    set(up, (free) => ({ start: Math.round(toss() * free) })),
    set(down, (free) => ({ start: free / 2 })),
    set(up, () => ({})),
  ];
}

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
 * One passage, starting from the heap the last one left. Letters rise a word at a
 * time on the beat, hold their cell while the filter closes, then drop back, or
 * through the floor if no later passage needs them.
 */
export function compose(k, columns, heap, seed) {
  const { source, text } = passages[k];
  const { words, rows } = wrap(text, columns);
  const stays = { ...supply(k + 1) }, toss = dice(seed);
  const letters = heap.map(({ char, rest }) => ({ char, heap: rest }));
  const landing = spread(words.length, 110), ways = stances(text, columns, dice(seed + 50));
  let read = 0;

  words.forEach((word, i) => {
    const lands = step(16 + landing[i]);
    word.letters.forEach((char, j) => {
      const column = word.column + j;
      const cost = (l) => Math.abs(l.heap.column - column) - l.heap.layer;
      const letter = letters
        .filter((l) => l.char === char && !l.cell)
        .reduce((best, l) => (cost(l) < cost(best) ? l : best));
      const cells = ways.map((way) => way[read]);
      Object.assign(letter, { cell: cells[0], cells, word: i, lands, dries: 0.86 + 0.14 * toss() });
      read++;
      letter.leaves = step(k < passages.length - 1 ? 320 + Math.floor(toss() * 44) : 356 + Math.floor(toss() * 8)); // the last one stays
    });
  });

  // Letters left behind settle first, then the others come down on top of them.
  const top = Array(columns).fill(0);
  for (const letter of letters.filter((l) => !l.cell).sort((a, b) => a.heap.layer - b.heap.layer)) {
    letter.rest = { column: letter.heap.column, layer: top[letter.heap.column]++ };
    stays[letter.char]--;
  }
  for (const letter of letters.filter((l) => l.cell).sort((a, b) => a.leaves - b.leaves)) {
    const { column } = letter.cell;
    if (stays[letter.char] > 0) {
      stays[letter.char]--;
      letter.rest = { column, layer: top[column]++ };
    }
  }
  return { k, source, text, rows, letters };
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
 * Where a letter is, and how far up out of the heap, 0 to 1. `view` turns cells and
 * heap layers into pixels. Letters move only up, down and across; when `view.still`
 * is set they change place in one step.
 */
export function place({ heap, cell, rest, lands, leaves }, t, view) {
  const go = view.still ? (x) => (x < 0.5 ? 0 : 1) : ease;
  if (!heap) { // rain
    const u = Math.min(1, Math.max(0, (t - lands + FALL) / FALL)), y = view.layer(rest.layer);
    return { x: view.column(rest.column), y: view.sky + (y - view.sky) * (view.still ? go(u) : u * u), up: 0 };
  }
  const heapY = view.layer(heap.layer);
  if (!cell) return { x: view.column(heap.column), y: heapY + (view.layer(rest.layer) - heapY) * go((t - STRIKE + 2) / 1.5), up: 0 };
  const x = view.column(cell.column), y = view.row(cell.row);
  if (t < leaves) {
    const u = (t - lands + RISE) / RISE, from = view.column(heap.column), up = go(u / 0.62);
    return { x: from + (x - from) * go((u - 0.62) / 0.38), y: heapY + (y - heapY) * up, up };
  }
  const u = Math.min(1, (t - leaves) / FALL), down = view.still ? go(u) : u * u;
  return { x, y: y + ((rest ? view.layer(rest.layer) : view.floor) - y) * down, up: 1 - down };
}

/** What a letter rests in at second `t` of its passage: its cell on the page, its place in the heap, or null while it moves. */
export function rests({ heap, cell, rest, lands, leaves }, t) {
  if (!heap) return t < lands ? null : rest;
  if (!cell) return t < STRIKE - 2 ? heap : t < STRIKE - 0.5 ? null : rest;
  if (t < lands) return t < lands - RISE ? heap : null;
  return t < leaves ? cell : (t >= leaves + FALL && rest) || null;
}

const number = (char) => char.charCodeAt(0) - 65;
/** The note a letter is named after, in semitones above A. After G the names begin again: H, O and V are A as well. */
export const degree = (char) => [0, 2, 3, 5, 7, 8, 10][number(char) % 7];
/** The same letter always sings the same note: A minor, every second lap of seven letters an octave higher. */
export const tune = (char) => 24 + degree(char) + 12 * (Math.floor(number(char) / 7) % 2);

/** The fuller the page, the fuller the band: while a passage gathers, then once it holds. */
const band = [
  ["kick snare hat chord", "kick snare hat ride bass chord"],
  ["kick snare hat bass chord", "kick snare hat ride bass chord line"],
  ["kick snare hat ride bass chord", "kick snare hat ride bass chord line"],
  ["kick snare hat ride bass chord line", "kick snare hat ride bass chord line"],
  ["hat bass chord", "kick snare hat ride bass chord"],
  ["chord line", "kick snare hat ride bass chord line"],
  ["kick snare hat ride bass chord", "kick snare hat ride bass chord line"],
  ["kick snare hat bass chord", "kick snare hat ride bass chord"],
  ["kick snare hat ride bass chord", "kick snare hat ride bass chord line"],
  ["hat bass chord line", "kick snare hat ride bass chord line"],
  ["kick snare hat chord", "kick snare hat bass chord"],
  ["hat chord", "kick hat chord"],
  ["hat chord", "kick snare hat chord"], // the rain
].map((halves) => halves.map((names) => new Set(names.split(" "))));

const DRUMS = new Set(["kick", "snare", "hat", "ride"]);
/**
 * Is this player in, `t` seconds into the round? The bass holds back for two bars before a passage lands and all drums
 * for one, kick and snare leave the last bar to the falling letters, and nobody drums once the last passage has been held.
 */
export function plays(name, t, mix) {
  const n = count(t), k = Math.min(passages.length, Math.floor(n / 384)), into = n - k * 384;
  if (name === "bass" && mix && take(mix).hand) return true; // one hand plays it together with the tune
  if (name === "bass" && into >= 96 && into < 128) return false;
  if (DRUMS.has(name) && ((into >= 112 && into < 128) || (k === passages.length - 1 && into >= 320))) return false;
  if ((name === "kick" || name === "snare") && into >= 368) return false;
  return (mix && name === take(mix).lead) || band[k][into < (k < passages.length ? 128 : 64) ? 0 : 1].has(name);
}

/** The sixteenth in which this player last struck, the seconds since, and how hard, looking `back` over one bar. `heeds` can leave strikes out. */
export function last(player, t, mix, heeds = () => true, back = 16) {
  let n = count(t);
  if (step(n, mix) > t) n--;
  for (let m = n; m > n - back && m >= 0; m--) {
    const hit = plays(player, m * SIXTEENTH, mix) ? strike(mix, player, m) : 0;
    if (hit && heeds(m)) return { n: m, since: t - step(m, mix), hit };
  }
  return { since: Infinity, hit: 0 };
}

/** What the band is doing at second `t` of the round: five players, each from 0 to 1, as high as it was hit and 0 once it has rung out. */
export function heard(t, mix) {
  const ring = (seconds, ...players) => Math.max(...players.map((player) => {
    const { since, hit } = last(player, t, mix);
    return hit * Math.exp(-since / seconds);
  }));
  return { kick: ring(0.12, "kick"), clap: ring(0.1, "snare"), hat: ring(0.05, "hat", "ride"), bass: ring(0.3, "bass"), line: ring(0.16, "line", "chord") };
}

/** Each pitch of a line that leads belongs to some of the last consonants, the commonest pitch to the commonest letter. */
const singers = ["T", "S", "N", "R", "W", "PV", "Y", "QXZ"], ranks = {};
function rank(mix) {
  if (ranks[mix]) return ranks[mix];
  const often = {};
  for (const step of take(mix).line) if (step?.hit) often[step.note] = (often[step.note] ?? 0) + 1;
  return (ranks[mix] = Object.keys(often).sort((a, b) => often[b] - often[a]));
}
/** Whether this letter answers this pitch. Every letter has a pitch, and every pitch a letter. */
function answers(char, note, mix) {
  const pitches = rank(mix), own = singers.findIndex((letters) => letters.includes(char));
  return pitches.indexOf(`${note}`) % singers.length === own % Math.min(pitches.length, singers.length);
}

/**
 * How brightly each letter answers the band at second `t`, 0 to 1. Chords own the vowels, the bass
 * owns B to M, and the line where it leads the band, or else the hat, owns the rest.
 */
export function lights(t, mix) {
  const glow = (player, heeds) => { const { since, hit } = last(player, t, mix, heeds); return hit * Math.exp(-since / 0.14); };
  const vowel = glow("chord"), low = glow("bass"), { lead, line } = take(mix), sings = lead === "line", top = sings ? 0 : glow("hat");
  const lit = {};
  for (const char of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    lit[char] = "AEIOU".includes(char) ? vowel : char < "N" ? low
      : sings ? glow("line", (m) => answers(char, line[m % line.length].note, mix)) : top;
  }
  return lit;
}

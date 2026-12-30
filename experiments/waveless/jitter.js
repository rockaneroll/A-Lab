// How the drums make the text jump and swap. All of it happens on one clock and at once: nothing glides.
import { shade } from "../../src/lines.js";
import { place, rests } from "./score.js";

/** Seconds from one decision to the next. */
export const TICK = 1 / 30;
/** What has been put out of place goes back by chance: this likely at every tick, each letter for itself. */
export const RESET = 0.24;

// The ways a letter can be drawn.
export const PLAIN = 0;
export const BOX = 1; // cut out of a bright box
export const BARE = 2; // alone, with no lines around it
export const GAP = 3; // cut out of a dimmer box
export const SOLID = 4; // solid, on a dim box

const WORDS = 0.24; // how likely a clap is to catch a word
const SIGNS = 0.08; // how often a hat swaps a letter for a sign instead of changing how it is drawn
const signs = "&#%+=?!£€<>"; // all as tall as a capital

/** How the whole text is drawn in each of the score's eight stances. */
const looks = [PLAIN, PLAIN, PLAIN, PLAIN, PLAIN, PLAIN, BOX, BARE];
/** What a bass note draws round every letter, in shares of a cell. Half of the time it is nothing. */
const frames = [{ box: 0.02 }, { box: 0.05 }, { box: 0.1 }, { bar: 0.1 }];
/** What a note of the line does to one letter. */
const quirks = [
  { bar: 0.1 }, { sign: true }, { style: BOX }, { style: BARE },
  { x: 0.5 }, { x: -0.5 }, { y: 0.5 }, { y: -0.5 },
];

/** The colours once ground and lines have traded places. The ground is brighter then, so the quiet words are too. */
export const traded = ({ ground, faint, quiet, ink }) => ({ "--ground": faint, "--faint": ground, "--quiet": shade(quiet, ink, 0.7) });

/**
 * Feed it what the player's levels() say, once a tick; ask it where each letter is and how it looks.
 * `toss` gives a number from 0 to 1.
 */
export function jitter(toss) {
  const out = new Map(); // every letter that is out of place, and how
  let was = {}, stance = 0, frame = {};
  const any = (list) => list[Math.floor(toss() * list.length)];

  const self = {
    /** Whether the ground and the lines have changed colours. */
    turned: false,

    /** One tick: some letters go back, then each player that has struck since the last one moves something. */
    tick(levels, letters, t) {
      for (const letter of out.keys()) if (toss() < RESET) out.delete(letter);
      const struck = (player) => levels[player] > (was[player] ?? 0) + 0.02; // a level only ever falls until the next strike
      const page = letters.filter((l) => l.cell && rests(l, t) === l.cell);
      const heap = letters.filter((l) => rests(l, t)?.layer >= 0);

      // The kick sets the whole text another way than now, trades ground for lines and throws the heap, its top highest.
      if (struck("kick")) {
        stance = (stance + 1 + Math.floor(toss() * (looks.length - 1))) % looks.length;
        self.turned = !self.turned;
        for (const l of heap) out.set(l, { y: -(0.5 + toss()) * (0.1 + 0.09 * rests(l, t).layer) });
      }
      // The clap catches some words, all in the same way. The light strokes between two claps don't.
      if (struck("clap") && levels.clap > 0.5) {
        const style = 1 + Math.floor(toss() * 4), caught = new Map();
        for (const l of page) {
          if (!caught.has(l.word)) caught.set(l.word, toss() < WORDS);
          if (caught.get(l.word)) out.set(l, { style });
        }
      }
      // The hat picks one letter and changes it wherever it stands or lies.
      if (struck("hat") && letters.length) {
        const { char } = any(page.length ? page : letters), change = toss() < SIGNS ? { sign: true } : { style: Math.floor(toss() * 5) };
        for (const l of [...page, ...heap]) if (l.char === char) out.set(l, change);
      }
      if (struck("bass")) frame = toss() < 0.5 ? {} : any(frames);
      if (struck("line") && page.length) out.set(any(page), any(quirks));
      was = levels;
    },

    /** Everything goes home and stands as it was written. */
    settle() {
      out.clear();
      Object.assign(self, { turned: false });
      [was, stance, frame] = [{}, 0, {}];
    },

    /** Where a letter is at second `t` of its passage, as place() says it, and how it is drawn. */
    look(letter, t, view) {
      const at = place(letter, t, view), spot = rests(letter, t);
      if (!spot) return { ...at, char: letter.char, style: PLAIN, box: 0, bar: 0 };
      const stands = spot === letter.cell, { x = 0, y = 0, sign, ...change } = out.get(letter) ?? {};
      const cell = view.column(1) - view.column(0), home = stands ? letter.cells[stance] : null;
      return {
        x: (home ? view.column(home.column) : at.x) + x * cell,
        y: (home ? view.row(home.row) : at.y) + y * cell,
        up: at.up,
        char: sign ? signs[letter.char.charCodeAt(0) % signs.length] : letter.char,
        style: stands ? looks[stance] : PLAIN, box: 0, bar: 0, ...(stands ? frame : {}), ...change,
      };
    },
  };
  return self;
}

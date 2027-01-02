// The bar being played, as notes for two staves of the instrument panel.
import { SIXTEENTH, plays } from "./score.js";
import { chordAt, strike, take } from "./takes.js";

export const STEPS = 16; // sixteenths, so columns

const LOW = -19, HIGH = 26; // semitones from A2: the lowest note of the bass and the highest of the chords
const rise = (note) => (note - LOW) / (HIGH - LOW);

/**
 * Writes the bar around sixteenth n of the round. `at` is where in the bar the music is, or null while it
 * stands still: a note swells as it sounds and the beat being played is bright. A player that rests is not written.
 */
export function bar(n, mix, at = null) {
  const first = n - (n % STEPS), drums = [], tones = [];
  const beat = (i) => i >> 2, tone = (i) => (at !== null && beat(i) === beat(Math.floor(at)) ? 1 : 0.55);
  const swell = (i, hit) => (at === null || at < i ? 0 : hit * Math.exp((i - at) / 1.5));
  const hits = (player) => Array.from({ length: STEPS }, (_, i) => (plays(player, (first + i) * SIXTEENTH, mix) ? strike(mix, player, first + i) : 0));
  /** Heads under a beam for every beat in which a player strikes. */
  const beamed = (staff, way, strikes, height) => {
    for (let from = 0; from < STEPS; from += 4) {
      const notes = strikes.slice(from, from + 4).map((hit, i) => (hit ? { rise: height(from + i), lit: swell(from + i, hit) } : null));
      if (notes.some(Boolean)) staff.push({ from, notes, way, tone: tone(from) });
    }
  };
  /** Squares without a stem, each on its own. */
  const square = (staff, i, height, hit) => staff.push({ from: i, notes: [{ rise: height, lit: swell(i, hit) }], way: "chant", tone: tone(i) });

  // The drums as a drummer reads them: hats crossed on top, the snare in the middle, the kick at the foot.
  const hats = hits("hat").map((hit, i) => Math.max(hit, hits("ride")[i]));
  beamed(drums, "struck", hats, () => 1);
  hits("snare").forEach((hit, i) => {
    if (!hit) return;
    const from = i - (i % 4), under = hats.slice(from, from + 4).some(Boolean); // then the hats have the beam
    drums.push({ from: i, notes: [{ rise: 0.5, lit: swell(i, hit) }], beams: under ? 0 : 1, tone: tone(i) });
  });
  hits("kick").forEach((hit, i) => hit && square(drums, i, 0, hit));

  // The bass has a square for every sixteenth it holds, a chord two, its lowest voice and its highest. The line
  // goes over them in round notes, an octave up when it would run into the bass: note by note, or all of it where a hand plays one tune.
  const { bass, line, hand } = take(mix), note = (part, i) => part[(first + i) % part.length];
  for (let i = 0; i < STEPS; i++) {
    if (note(bass, i) && plays("bass", (first + i) * SIXTEENTH, mix)) square(tones, i, rise(note(bass, i).note), note(bass, i).hit);
  }
  hits("chord").forEach((hit, i) => hit && [0, 3].forEach((voice) => square(tones, i, rise(chordAt(first + i, mix).voices[voice]), hit)));
  beamed(tones, "beamed", hits("line"), (i) => rise(note(line, i).note + (hand || note(line, i).note < LOW + 24 ? 12 : 0)));
  return { drums, tones };
}

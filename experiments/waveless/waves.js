// What the band does to the page. Every drum sends a wave down the lines, and where none sounds they lie straight.
// A letter whose note is playing stands still in it.
import { dice } from "./dice.js";
import { SIXTEENTH, degree, last, plays } from "./score.js";
import { chordAt, take } from "./takes.js";
import { kick } from "./voices.js";

/** A wave is given at this many points from the top of the page to its foot. */
export const POINTS = 256;
/** How far around a standing letter the lines make room for it, in cells. */
export const CLEAR = 0.8;
/** The most a line is ever out of place, in cells. Further, and lines next to a standing letter would touch. */
export const MOST = 0.45;

const FROM = 0.014; // seconds into a kick, after its crack, from which it is drawn
const HOLD = 0.2; // seconds in which a letter lets go
const REST = 2; // sixteenths of silence for which it still waits for the same note again
const DRIFT = 0.25; // how far a wave sinks while the calm crosses the page. Faster, and its crests would flicker past.

/**
 * How each band moves the page. `span` is how much of its kick is drawn from top to foot, in seconds: the less, the
 * longer the waves. `far` is how far they throw the lines, in cells, `run` the sixteenths until the page is calm again
 * and `fade` how soon they weaken. `rise` is the sixteenths a wave takes to come, where it does not come at once.
 * `snare` is the size of that wave next to the kick's, and `teeth` the fewest and the most swings in it.
 */
const deep = { span: 0.041, far: 0.28, run: 4, fade: 1.8, rise: 0, snare: 0.75, teeth: [3, 13] };
const ways = {
  deep,
  techno: { ...deep, far: 0.22 }, // strikes often, and has to leave the letters legible
  dub: { ...deep, span: 0.022, far: 0.45, run: 8, fade: 1.2, snare: 0.5 }, // one long roller at half the speed
  ambient: { ...deep, span: 0.02, far: 0.4, run: 11, fade: 0.8, rise: 2, snare: 0.4, teeth: [2, 5] }, // breathes in and out
  acid: { ...deep, far: 0.21, snare: 0.55, sway: 0.11 }, // never still: the lines swing with the filter of the saw
  jungle: { ...deep, far: 0.22, run: 3, snare: 0.9, teeth: [5, 15], slices: 7 }, // chopped like its breaks
  garage: { ...deep, span: 0.062, far: 0.25, run: 2.5, teeth: [8, 20] }, // short and light
  electro: { ...deep, span: 0.035, far: 0.3, run: 5, stairs: 22 }, // a machine: it knows steps, not curves
};
const way = (mix) => ways[take(mix).name];

const TAU = 2 * Math.PI, smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const full = (wave) => { const peak = Math.max(...wave.map(Math.abs)); return wave.map((v) => v / peak); };

/** A wave without a pitch, of `least` to `most` swings, that joins end to end. */
function rough(least, most, seed) {
  const toss = dice(seed), parts = Array.from({ length: most - least + 1 }, (_, i) => [least + i, toss(), toss() * TAU]);
  return full(Float32Array.from({ length: POINTS }, (_, i) => parts.reduce((sum, [turns, size, from]) => sum + size * Math.sin((TAU * turns * i) / POINTS + from), 0)));
}
const HAT = rough(22, 32, 8);

const kicks = {}, snares = {};
/** The kick of this band as it sounds, top to bottom. */
function sounding({ name, kit }) {
  const rate = POINTS / ways[name].span, from = Math.round(FROM * rate);
  return (kicks[name] ??= full(kick(rate, { ...kit.kick, click: 0 })[0].slice(from, from + POINTS)));
}
const cracking = ({ name }) => (snares[name] ??= rough(...ways[name].teeth, 5));

/**
 * How much of its wave a kick gets. The first of a bar gets all of it, and so does every one with five sixteenths of
 * room before and after; those that crowd in between only ripple, or the page would flicker.
 */
function weight(part, n) {
  const bar = n - (n % 16);
  let lead = bar;
  for (let k = bar + 5; k <= n; k++) if (part[k % part.length]?.hit && k - lead >= 5) lead = k;
  return lead === n && n - bar <= 11 ? 1 : 0.5;
}

/** How far a kick throws the lines, in cells. */
export const reach = (mix) => way(mix).far;
/** The sixteenths after which a strike has left the page. */
export const lasts = (mix) => way(mix).run;

/**
 * How far every height of the page is out of place at second `t` of the round, in cells. A wave comes over the whole
 * page at once and sinks slowly, while the calm behind it runs from the top to the foot, and what still runs of the wave
 * before adds to it. Each strike goes the other way than the one before. `open` is the filter under a hand, 0 to 1: the
 * further it closes, the longer a wave has to be to get through.
 */
export function waves(t, mix, open = 1) {
  const out = new Float32Array(POINTS), band = take(mix), { far, run, fade, rise, snare, sway, slices, stairs } = way(mix);
  let room = 1, quiet = Infinity; // what the kick leaves to the others, and the seconds since any drum
  for (const [player, wave, size, long, weak] of [["kick", sounding(band), far, run, fade], ["snare", cracking(band), snare * far, run, fade + 1], ["hat", HAT, 0.05, 2, 1.5], ["ride", HAT, 0.05, 2, 1.5]]) {
    const part = band[player], strikes = (to) => part.slice(0, to).filter((step) => step?.hit).length;
    let left = 1, before = Infinity;
    for (;;) {
      const { n, since, hit } = last(player, t, mix, (m) => m < before, Math.ceil(long) + 1), gone = since / long / SIXTEENTH;
      if (!hit || gone >= 1) break;
      before = n;
      quiet = Math.min(quiet, since);
      const count = Math.floor(n / part.length) * strikes(part.length) + strikes((n % part.length) + 1);
      const loud = hit * (player === "kick" ? weight(part, n) : 1) * Math.exp(-weak * gone) * (rise ? smooth(since / rise / SIXTEENTH) : 1);
      const high = size * room * loud * (count % 2 ? 1 : -1), turn = player === "kick" ? 0 : n * 97;
      for (let i = Math.ceil(gone * POINTS); i < POINTS; i++) {
        const at = i - DRIFT * gone * POINTS, a = Math.floor(at), point = (k) => wave[(turn ? k + turn : Math.min(k, POINTS - 1)) % POINTS];
        out[i] += high * (point(a) + (point(a + 1) - point(a)) * (at - a)) * (gone ? smooth((i / POINTS - gone) / Math.min(0.15, gone)) : 1);
      }
      if (player === "kick") left = Math.min(left, 1 - 0.7 * Math.min(1, loud));
    }
    room = Math.min(room, left);
  }
  if (sway) {
    const swing = sway * room * Math.cos((Math.PI * t) / SIXTEENTH / 3) * (1 - smooth(quiet / SIXTEENTH / 4)); // the filter goes down and up every six sixteenths
    for (let i = 0; i < POINTS; i++) out[i] += swing * Math.sin((3.5 * TAU * i) / POINTS);
  }
  if (slices) for (let i = 0; i < POINTS; i++) if (Math.floor((i * slices) / POINTS) % 2) out[i] = -out[i];
  if (stairs) for (let i = 0; i < POINTS; i++) out[i] = out[Math.ceil((Math.floor((i * stairs) / POINTS) * POINTS) / stairs)];
  if (open < 1) {
    const stay = Math.exp(-1 / (1 + 30 * (1 - open) ** 2));
    for (const down of [1, -1]) for (let k = 1, i = down > 0 ? 1 : POINTS - 2; k < POINTS; k++, i += down) out[i] += (out[i - down] - out[i]) * stay;
  }
  const most = Math.max(...out.map(Math.abs));
  return most > MOST ? out.map((v) => (v * MOST) / most) : out;
}

/**
 * How firmly each letter stands at second `t`, 0 to 1: all that share their name with a note of the bass, the line or
 * the chord being struck. Of a chord these are its lowest voice and its highest, the two that are written on the panel.
 * A letter whose note is played over and over does not let go in between, or it would flicker. Where chords go on in
 * the echo, their letters stand again each time it comes round, less and less.
 */
export function standing(t, mix) {
  const band = take(mix), pace = band.sixteenth / SIXTEENTH, firm = {};
  const sing = (note, over, loud = 1) => { const name = ((note % 12) + 12) % 12; firm[name] = Math.max(firm[name] ?? 0, loud * (over > 0 ? Math.exp((-over * pace) / HOLD) : 1)); };
  for (const player of ["bass", "line"]) {
    const { n, since, hit } = plays(player, t, mix) ? last(player, t, mix, undefined, 40) : { hit: 0 }, part = band[player];
    if (!hit) continue;
    const { note } = part[n % part.length], at = (k) => part[(n + k) % part.length];
    let long = 1, rest = 0;
    while (long < 40 && at(long) && !at(long).hit) long++;
    while (rest < REST && !at(long + rest)) rest++;
    sing(note, since - (at(long + rest)?.note === note ? long + rest : long) * SIXTEENTH);
  }
  const { echo, back, gap } = band.desk;
  for (let k = 0; k <= (echo * back > 0.5 ? 4 : 0); k++) {
    const { n, since, hit } = last("chord", t - k * gap * SIXTEENTH, mix);
    if (hit) for (const voice of [0, 3]) sing(chordAt(n, mix).voices[voice], since - band.kit.keys.fall / pace, k ? echo * back ** (k - 1) : 1);
  }
  return (char) => firm[degree(char)] ?? 0;
}

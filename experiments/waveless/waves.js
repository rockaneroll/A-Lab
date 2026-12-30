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

const FROM = 0.014, SPAN = 0.041; // the part of a kick that is drawn, in seconds: after the crack, two or three swings
const DRIFT = 0.25; // how far a wave sinks while the calm crosses the page. Faster, and its crests would flicker past.
const HOLD = 0.2; // seconds in which a letter lets go

const TAU = 2 * Math.PI, smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const full = (wave) => { const peak = Math.max(...wave.map(Math.abs)); return wave.map((v) => v / peak); };

/** A wave without a pitch, of `least` to `most` swings, that joins end to end. */
function rough(least, most, seed) {
  const toss = dice(seed), parts = Array.from({ length: most - least + 1 }, (_, i) => [least + i, toss(), toss() * TAU]);
  return full(Float32Array.from({ length: POINTS }, (_, i) => parts.reduce((sum, [turns, size, from]) => sum + size * Math.sin((TAU * turns * i) / POINTS + from), 0)));
}
const SNARE = rough(3, 13, 5), HAT = rough(22, 32, 8);

const kicks = {};
/** The kick of this band as it sounds, top to bottom. */
function sounding({ name, kit }) {
  const rate = POINTS / SPAN, from = Math.round(FROM * rate);
  return (kicks[name] ??= full(kick(rate, { ...kit.kick, click: 0 })[0].slice(from, from + POINTS)));
}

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

/** How far a kick throws the lines, in cells. A band that drives its drums strikes often, and has to leave the letters legible. */
export const reach = (mix) => (take(mix).desk.push > 1.25 ? 0.25 : 0.35);

/**
 * How far every height of the page is out of place at second `t` of the round, in cells. A wave comes over the whole
 * page at once and sinks slowly, while the calm behind it runs from the top to the foot: within a beat after a kick or a
 * snare, within half of one after a hat. Each strike goes the other way than the one before. `open` is the filter under a hand, 0 to 1: the further it
 * closes, the longer a wave has to be to get through.
 */
export function waves(t, mix, open = 1) {
  const out = new Float32Array(POINTS), band = take(mix), far = reach(mix);
  let room = 1; // what the kick leaves to the others
  for (const [player, wave, size, run, fade] of [["kick", sounding(band), far, 4, 1.8], ["snare", SNARE, 0.75 * far, 4, 2.8], ["hat", HAT, 0.05, 2, 1.5], ["ride", HAT, 0.05, 2, 1.5]]) {
    const { n, since, hit } = last(player, t, mix), gone = since / run / SIXTEENTH, part = band[player];
    if (!hit || gone >= 1) continue;
    const strikes = (to) => part.slice(0, to).filter((step) => step?.hit).length;
    const count = Math.floor(n / part.length) * strikes(part.length) + strikes((n % part.length) + 1);
    const loud = hit * (player === "kick" ? weight(part, n) : 1) * Math.exp(-fade * gone), high = size * room * loud * (count % 2 ? 1 : -1), turn = player === "kick" ? 0 : n * 97;
    for (let i = Math.ceil(gone * POINTS); i < POINTS; i++) {
      const at = i - DRIFT * gone * POINTS, a = Math.floor(at), point = (k) => wave[(turn ? k + turn : Math.min(k, POINTS - 1)) % POINTS];
      out[i] += high * (point(a) + (point(a + 1) - point(a)) * (at - a)) * (gone ? smooth((i / POINTS - gone) / Math.min(0.15, gone)) : 1);
    }
    if (player === "kick") room = 1 - 0.7 * Math.min(1, loud);
  }
  if (open < 1) {
    const stay = Math.exp(-1 / (1 + 30 * (1 - open) ** 2));
    for (const way of [1, -1]) for (let k = 1, i = way > 0 ? 1 : POINTS - 2; k < POINTS; k++, i += way) out[i] += (out[i - way] - out[i]) * stay;
  }
  const most = Math.max(...out.map(Math.abs));
  return most > MOST ? out.map((v) => (v * MOST) / most) : out;
}

/**
 * How firmly each letter stands at second `t`, 0 to 1: all that share their name with a note of the bass, the line or
 * the chord being struck. Of a chord these are its lowest voice and its highest, the two that are written on the panel.
 */
export function standing(t, mix) {
  const band = take(mix), pace = band.sixteenth / SIXTEENTH, firm = {};
  const sing = (note, over) => { const name = ((note % 12) + 12) % 12; firm[name] = Math.max(firm[name] ?? 0, over > 0 ? Math.exp((-over * pace) / HOLD) : 1); };
  for (const player of ["bass", "line"]) {
    const { n, since, hit } = plays(player, t, mix) ? last(player, t, mix, undefined, 40) : { hit: 0 }, part = band[player];
    if (!hit) continue;
    let long = 1;
    for (let next; long < 40 && (next = part[(n + long) % part.length]) && !next.hit; long++);
    sing(part[n % part.length].note, since - long * SIXTEENTH);
  }
  const { n, since, hit } = last("chord", t, mix);
  if (hit) for (const voice of [0, 3]) sing(chordAt(n, mix).voices[voice], since - band.kit.keys.fall / pace);
  return (char) => firm[degree(char)] ?? 0;
}

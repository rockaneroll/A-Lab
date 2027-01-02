// Who plays, by name. "acid" is that band as its button plays it. "acid 3F2A" is the same band on sheet 3F2A: its
// own sounds and its own way of striking, in another key, at a pace of its own, over other chords, with another tune.
import { dice } from "./dice.js";
import { mixes } from "./mixes.js";

const takes = {};
/** Everything about the band of this name. */
export const take = (name) => mixes[name] ?? (takes[name] ??= vary(mixes[name.split(" ")[0]], parseInt(name.split(" ")[1], 16)));

/** The harmony at sixteenth n. It turns an eighth before the bar does. */
export const chordAt = (n, name) => over(take(name).harmony, n);
const over = (harmony, n) => { const now = harmony[Math.floor((n + 2) / 16) % 8]; return ((n + 2) % 16 >= 8 && now.turn) || now; };

/** How hard a player strikes at sixteenth n, 0 to 1. The band, the letters and the page all ask here. */
export const strike = (name, player, n) => { const part = take(name)[player]; return part[n % part.length]?.hit ?? 0; };

/** Whether two notes grate: the higher one a semitone above the lower, or that and some octaves. */
const grates = (a, b) => Math.abs(a - b) % 12 === 1;
/** A note too low for the staves, and for small speakers, goes up an octave. */
const lifted = (note) => (note < -19 ? note + 12 : note);
/** The shortest length that both loops go into. */
const whole = (a, b) => { let n = a; while (n % b) n += a; return n; };
const longer = (loop, length) => Array.from({ length }, (_, n) => (loop[n % loop.length] ? { ...loop[n % loop.length] } : null));

function vary(band, seed) {
  const toss = dice(seed), some = (list) => list[Math.floor(toss() * list.length)];
  const { harmony: written, desk } = band, silent = !band.chord.some(Boolean);

  // Other chords: home first, then a walk among those the band knows, a bar or two on each. A band that knows only one borrows.
  const known = (list) => list.filter(({ root }, i) => root !== written[0].root && list.findIndex((c) => c.root === root) === i);
  const away = known(written).length ? known(written) : known(mixes.jungle.harmony), harmony = [];
  while (harmony.length < 8) {
    const next = harmony.length ? some([written[0], ...away].filter((c) => c !== harmony.at(-1))) : written[0];
    harmony.push(...Array(some([1, 2, 2])).fill(next));
  }
  harmony.length = 8;
  const moved = (n) => over(harmony, n).root - over(written, n).root;

  // The bass goes where the chords go. A note that is held stays where it was struck.
  const bass = longer(band.bass, whole(band.bass.length, 128));
  let by = 0;
  bass.forEach((note, n) => { if (note) { if (note.hit) by = moved(n); note.note = lifted(note.note + by); } });

  // The tune keeps its shape while its notes trade places, and starts somewhere else in the bar. Where nobody plays
  // chords it moves with the bass. Elsewhere a note that would grate gives way to the nearest one that does not.
  const pitches = [...new Set(band.line.filter(Boolean).map(({ note }) => note))], order = pitches.map((note) => [toss(), note]).sort(([a], [b]) => a - b);
  const swap = new Map(pitches.map((note, i) => [note, order[i][1]])), turn = some([0, 4, 6, 8, 12]);
  let line = longer(band.line, whole(band.line.length, 128)).map((_, n, { length }) => band.line[(n + turn) % length % band.line.length]);
  // Under a hand it stays the tune it is: whole bars of it come in another order, each over the chord it was made for.
  if (band.hand) {
    swap.forEach((_, note) => swap.set(note, note));
    const bars = Array.from({ length: band.line.length / 16 }, (_, k) => 16 * k), root = (from, n) => over(from, n).root;
    line = bars.flatMap((n) => { const from = some(bars.filter((m) => root(written, m) === root(harmony, n))); return band.line.slice(from, from + 16); });
  }
  let sung = 0;
  const tune = line.map((step, n) => {
    if (!step) return null;
    if (step.hit || !sung) {
      const { root, voices } = over(harmony, n), wish = swap.get(step.note);
      const under = [bass[n % bass.length]?.note ?? root, ...voices], [clear] = [pitches, voices].map((from) => from.filter((note) => !under.some((voice) => grates(note, voice)))).filter((left) => left.length);
      sung = silent ? lifted(wish + moved(n)) : (clear ?? voices).reduce((best, note) => (Math.abs(note - wish) < Math.abs(best - wish) ? note : best));
    }
    return { ...step, note: sung };
  });

  // The drums keep their beat and change what is between: a kick more, a few soft snares, hats leaned on elsewhere.
  const [kick, snare, hat] = ["kick", "snare", "hat"].map((player) => longer(band[player], 64)), busy = band.kick.filter(Boolean).length / band.kick.length > 0.1;
  const lean = Array.from({ length: 8 }, () => 0.6 + 0.4 * toss());
  hat.forEach((hit, n) => { if (hit) hit.hit *= lean[n % 8]; });
  if (busy) for (let bar = 0; bar < 4; bar++) {
    const extra = 16 * bar + some([3, 6, 7, 11, 13, 14]), ghost = 16 * bar + some([1, 3, 6, 7, 9, 11, 15]);
    if (bar % 2 && !kick[extra] && !snare[extra]) kick[extra] = { hit: 0.6 };
    if (!snare[ghost] && !kick[ghost]) snare[ghost] = { hit: 0.25 };
  }

  const pace = 0.97 + 0.06 * toss(), tilt = 2 ** (toss() - 0.5);
  return {
    ...band, harmony, bass, line: tune, kick, snare, hat,
    key: band.key + some(band.hand?.keys ?? [-2, -1, 0, 1, 2, 3]),
    sixteenth: Math.round(48000 * band.sixteenth * pace) / 48000,
    desk: { ...desk, low: desk.low * tilt, high: desk.high * tilt, gap: some([2, 3, 3, 4]) },
  };
}

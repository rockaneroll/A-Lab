// The three buttons. Each is a band of its own: when it strikes, what it plays, how it sounds and the room it stands in.

/** A rhythm, one sign to a sixteenth: a digit is how hard it strikes, a dot rests. */
const beat = (...bars) => [...bars.join("")].map((sign) => (sign === "." ? null : { hit: sign / 9 }));

/** A loop of `length` sixteenths from [start, note, how long, how hard, slides into the next]. Notes are semitones from A2. */
function notes(length, list) {
  const steps = Array(length).fill(null);
  for (const [at, note, long, hit = 1, slide = false] of list) {
    for (let i = 0; i < long; i++) steps[(at + i) % length] = { note, hit: i ? 0 : hit, slide: slide && i === long - 1 };
  }
  return steps;
}

/** Eight bars of A minor: a root for the bass, and four voices spread wide above it that keep every tone they can. */
export const harmony = [
  { root: -12, voices: [3, 10, 19, 26] }, { root: -12, voices: [3, 10, 19, 26] },
  { root: -19, voices: [3, 8, 19, 24] }, { root: -16, voices: [3, 10, 19, 24] },
  { root: -9, voices: [7, 10, 17, 26] }, { root: -9, voices: [7, 10, 17, 26] },
  { root: -14, voices: [5, 12, 19, 26] }, { root: -17, voices: [5, 10, 14, 24] },
];
/** The harmony at sixteenth n. It turns an eighth before the bar does. */
export const chordAt = (n) => harmony[Math.floor((n + 2) / 16) % 8];

/**
 * Under the patterns: `kit` is how each struck sound is made, `over` the overtones of the bass, and
 * `desk` the mixing desk. On the desk `low` and `high` are the two ends of the filter in hertz, `pump`
 * is how far the band ducks under the kick, `push` how hard the drums are driven, `fall` how soon a
 * bass note fades, `seconds` how long the room rings, and `gap` the sixteenths between two echoes.
 */
export const mixes = {
  // A two-step break, a sub that hardly lets go, and wide pads that dip for the kick.
  deep: {
    lead: "chord", // whoever carries the band never leaves it
    kick: beat("9.........8....."),
    snare: beat("....9..2.3..9..1", "....9..2.3..9..1", "....9..2.3..9..1", "....9..2.3....9."),
    hat: beat("5.4.8.4.5.4.8.4."),
    ride: beat("6...5...6...5..."),
    chord: beat("......4.......7."),
    bass: notes(128, [
      [0, -12, 22], [22, 0, 4], [26, -12, 4], [30, -19, 16], [46, -16, 13], [59, -4, 3], [62, -9, 24],
      [86, -5, 4], [90, -9, 4], [94, -14, 8], [102, -2, 4], [106, -14, 4], [110, -17, 16], [126, -12, 2],
    ]),
    line: notes(128, [[6, 26, 6], [12, 22, 12], [38, 24, 6], [44, 19, 14], [70, 22, 6], [76, 26, 14], [102, 24, 6], [108, 22, 6], [114, 19, 11]]),
    kit: {
      kick: { from: 190, to: 56, drop: 0.012, ring: 0.11, click: 0.25, push: 1.6 },
      snare: { hz: 186, skin: 0.7, ring: 0.05, bright: 2300, snap: 0.05, wires: 3.6, air: 0.35 },
      hat: { hz: 7600, ring: 0.026, metal: 0.06 },
      ride: { hz: 8800, ring: 0.09, metal: 0.12 },
      keys: { bright: [1, 0.6, 0.35, 0.3, 0.2, 0.12, 0.1, 0.06], dull: [1, 0.3, 0.06], edge: 0.09, fall: 0.3 },
    },
    over: [1, 0.45, 0.22, 0.1, 0.08],
    desk: {
      kick: 0.5, snare: 0.41, hat: 0.32, ride: 0.23, push: 1.2, bass: 0.225, fall: 12, pad: 0.055, keys: 0.45, acid: 0, solo: 0.08,
      low: 700, high: 2600, pump: 0.4, room: 0.15, seconds: 0.9, echo: 0.45, back: 0.35, gap: 2, throw: 0,
    },
  },
  // Three or four kicks to the bar, sixteenth hats, and one saw behind a filter that sweeps down and up again every six sixteenths.
  acid: {
    lead: "line",
    kick: beat("9.....7...8.....", "9..7......8..6.."),
    snare: beat("....9..3.3..9.3.", "....9..3.3..9.34"),
    hat: beat("8338338383383383"),
    ride: beat("................"),
    chord: beat("................"),
    bass: notes(32, [[2, -12, 2], [7, -12, 2], [11, -12, 1], [14, -12, 2], [18, -12, 2], [23, -12, 2], [27, -14, 1], [30, -9, 2]]),
    line: notes(32, [
      [0, -12, 1, 1], [1, -12, 1, 0.6], [2, 0, 1, 0.6, true], [3, -12, 1, 0.6], [5, -9, 1, 0.6], [6, -12, 1, 0.6], [7, 0, 1, 1],
      [8, -2, 1, 0.6, true], [9, -12, 1, 0.6], [11, -12, 1, 1], [12, -12, 1, 0.6], [13, -5, 1, 0.6, true], [14, -9, 1, 0.6], [15, -12, 1, 0.6],
      [16, -12, 1, 1], [17, -12, 1, 0.6], [18, 0, 1, 0.6, true], [19, 3, 1, 0.6], [21, 0, 1, 0.6], [22, -12, 1, 0.6], [23, -2, 1, 1],
      [24, -12, 1, 0.6, true], [25, 0, 1, 0.6], [27, -14, 1, 1], [28, -12, 1, 0.6], [29, -9, 1, 0.6, true], [30, -7, 1, 0.6], [31, -5, 1, 1],
    ]),
    kit: {
      kick: { from: 260, to: 52, drop: 0.016, ring: 0.15, click: 0.5, push: 3 },
      snare: { hz: 210, skin: 1, ring: 0.04, bright: 1700, snap: 0.05, wires: 2.4, air: 0.5, hands: 3 },
      hat: { hz: 6800, ring: 0.018, metal: 0.5 },
      ride: { hz: 6800, ring: 0.1, metal: 0.5 },
      keys: { bright: [1, 0.7, 0.5, 0.4, 0.3, 0.25, 0.2, 0.15], dull: [1, 0.5, 0.2], edge: 0.04, fall: 0.07 },
    },
    over: [1, 0.6, 0.4, 0.25, 0.15],
    desk: {
      kick: 0.46, snare: 0.3, hat: 0.26, ride: 0, push: 2.4, bass: 0.26, fall: 0.12, pad: 0, keys: 0, acid: 0.55, solo: 0,
      low: 750, high: 2800, pump: 0.55, room: 0.06, seconds: 0.45, echo: 0.2, back: 0.15, gap: 3, throw: 0,
    },
  },
  // Half the speed: one kick, one snare, and chords cut short that go on in the echo.
  dub: {
    lead: "chord",
    kick: beat("9...............", "9.........5....."),
    snare: beat("........9.......", "........9.....2."),
    hat: beat("....6.......6...", "....6.......6.3."),
    ride: beat("................"),
    chord: beat("....8.......6...", "....8..........."),
    bass: notes(128, harmony.flatMap(({ root }, bar) => [[16 * bar, root, 5], [16 * bar + 6, root, 2], [16 * bar + 11, root + 7, 3]])),
    line: notes(128, [[22, 24, 2], [54, 19, 2], [86, 22, 2], [118, 17, 2]]),
    kit: {
      kick: { from: 110, to: 47, drop: 0.024, ring: 0.24, click: 0.08, push: 1.2 },
      snare: { hz: 240, skin: 1, ring: 0.03, bright: 1500, snap: 0.09, wires: 1.8, air: 0.2 },
      hat: { hz: 5200, ring: 0.035, metal: 0 },
      ride: { hz: 5200, ring: 0.2, metal: 0 },
      keys: { bright: [1, 0.8, 0.7, 0.55, 0.45, 0.4, 0.3, 0.25, 0.2, 0.18, 0.15, 0.12], dull: [1, 0.4, 0.15], edge: 0.05, fall: 0.09 },
    },
    over: [1, 0.4, 0.2, 0.06, 0.03],
    desk: {
      kick: 0.57, snare: 0.44, hat: 0.33, ride: 0, push: 1, bass: 0.295, fall: 0.7, pad: 0, keys: 1.32, acid: 0, solo: 0.13,
      low: 600, high: 2400, pump: 0.15, room: 0.32, seconds: 4.5, echo: 1, back: 0.72, gap: 3, throw: 0.35,
    },
  },
};

/** How hard a player strikes at sixteenth n, 0 to 1. The band, the letters and the page all ask here. */
export const strike = (mix, player, n) => mixes[mix][player][n % mixes[mix][player].length]?.hit ?? 0;

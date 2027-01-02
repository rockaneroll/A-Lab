// The eight buttons. Each is a band of its own: how fast it goes, when it strikes, what it plays, how it sounds and the room it stands in.

/** A rhythm, one sign to a sixteenth: a digit is how hard it strikes, a dot rests, and b is the heel of the hand on a lower drum. */
const beat = (...bars) => [...bars.join("")].map((sign) => (sign === "." ? null : sign === "b" ? { hit: 0.5, low: true } : { hit: sign / 9 }));

/** A loop of `length` sixteenths from [start, note, how long, how hard, slides into the next]. Notes are semitones from A2. */
function notes(length, list) {
  const steps = Array(length).fill(null);
  for (const [at, note, long, hit = 1, slide = false] of list) {
    for (let i = 0; i < long; i++) steps[(at + i) % length] = { note, hit: i ? 0 : hit, slide: slide && i === long - 1 };
  }
  return steps;
}

/** A bass that does the same over every root: `bar` gets a root and the number of its bar, and lists the notes of that bar. */
const under = (harmony, bar) => notes(128, harmony.flatMap(({ root }, k) => bar(root, k).map(([at, ...note]) => [16 * k + at, ...note])));

/**
 * A tune as a hand plays it, a text to each bar with "sixteenth:note" for every note. After it may stand ' leaned on,
 * , barely touched, ^ crushed in from just below, or ~ left ringing in the echo.
 */
const sung = (...bars) => {
  const steps = Array(16 * bars.length).fill(null);
  bars.forEach((bar, k) => bar.split(" ").forEach((word) => {
    const [, at, note, marks] = word.match(/^(\d+):(-?\d+)(.*)$/), has = (mark) => marks.includes(mark);
    steps[16 * k + +at] = { note: +note, hit: has("'") ? 1 : has(",") ? 0.4 : 0.83, ...(has("^") && { crushed: true }), ...(has("~") && { thrown: true }) };
  }));
  return steps;
};

/** A chord: a root for the bass and four voices above it. */
const chord = (root, ...voices) => ({ root, voices });

/** Eight bars of A minor, in voices spread wide that keep every tone they can. */
const wide = [
  chord(-12, 3, 10, 19, 26), chord(-12, 3, 10, 19, 26), chord(-19, 3, 8, 19, 24), chord(-16, 3, 10, 19, 24),
  chord(-9, 7, 10, 17, 26), chord(-9, 7, 10, 17, 26), chord(-14, 5, 12, 19, 26), chord(-17, 5, 10, 14, 24),
];
/** Dark, with a ninth in the middle. */
const night = [
  chord(-12, 3, 10, 14, 19), chord(-12, 3, 10, 14, 19), chord(-16, 0, 7, 15, 19), chord(-16, 0, 7, 15, 19),
  chord(-12, 3, 10, 14, 19), chord(-12, 3, 10, 14, 19), chord(-14, 5, 10, 14, 17), chord(-17, 5, 10, 14, 19),
];
/** The ground walks down and comes round while two of the voices stay. The last of four turns halfway. */
const walk = [0, 1].flatMap(() => [chord(-4, 12, 15, 19, 22), chord(-5, 10, 15, 19, 22), chord(0, 7, 12, 15, 22), { ...chord(-2, 10, 15, 17, 22), turn: chord(-2, 10, 14, 17, 22) }]);
/** Three blocks. */
const blocks = [
  chord(-12, 12, 15, 19, 24), chord(-12, 12, 15, 19, 24), chord(-12, 12, 15, 19, 24), chord(-12, 12, 15, 19, 24),
  chord(-16, 12, 15, 19, 24), chord(-16, 12, 15, 19, 24), chord(-14, 10, 15, 17, 22), chord(-14, 10, 15, 17, 22),
];
/** One chord that hangs in the air. */
const hung = Array(8).fill(chord(-12, 3, 10, 17, 22));
/** Two bars to a chord, and wide open. */
const slow = [
  chord(-16, 0, 7, 15, 22), chord(-16, 0, 7, 15, 22), chord(-9, 7, 12, 19, 22), chord(-9, 7, 12, 19, 22),
  chord(-12, 3, 10, 19, 26), chord(-12, 3, 10, 19, 26), chord(-14, 5, 12, 17, 22), chord(-14, 5, 12, 17, 22),
];

/**
 * A band first says how long a sixteenth lasts, in seconds, how late every second one comes, as a share of
 * it, and its key, in semitones above A minor, in which all of it is written. Under the patterns `kit` is
 * how each struck sound is made, `over` the overtones of the bass, and `desk` the mixing desk. On the desk
 * `low` and `high` are the two ends of the filter in hertz, `pump` is how far the band ducks under the kick,
 * `push` how hard the drums are driven, `swell` how slowly a bass note sets in and `fall` how soon it fades,
 * `twin` a second bass a hair above the first, `seconds` how long the room rings, and `gap` the sixteenths
 * between two echoes. The line is an `acid` saw, a `solo` voice or struck like a `bell`.
 *
 * A band with a `hand` is not a machine: no stroke of it falls quite where it is written or as hard, and its bass and its
 * line are one instrument, an `organ` low down, struck and let go. `late` is how far that hand swings, and `keys` are the
 * steps its sheets may move it by, for higher up it would be another instrument. It has a `rim` beside the snare and a `top`
 * that rings with the chords, and a chord may `turn` into another halfway through its bar. In its kit, `by` names the maker of a sound.
 */
export const mixes = {
  // A two-step break, a sub that hardly lets go, and wide pads that dip for the kick.
  deep: {
    sixteenth: 0.08625, late: 0.004 / 0.08625, key: 0, harmony: wide,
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
      kick: 0.5, snare: 0.41, hat: 0.32, ride: 0.23, push: 1.2, bass: 0.225, fall: 12, pad: 0.055, keys: 0.45, solo: 0.08,
      low: 700, high: 2600, pump: 0.4, room: 0.15, seconds: 0.9, echo: 0.45, back: 0.35, gap: 2, throw: 0,
    },
  },
  // Three or four kicks to the bar, sixteenth hats, and one saw behind a filter that sweeps down and up again every six sixteenths.
  acid: {
    sixteenth: 0.08625, late: 0.004 / 0.08625, key: 0, harmony: hung,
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
      kick: 0.46, snare: 0.3, hat: 0.26, ride: 0, push: 2.4, bass: 0.26, fall: 0.12, pad: 0, keys: 0, acid: 0.55,
      low: 750, high: 2800, pump: 0.55, room: 0.06, seconds: 0.45, echo: 0.2, back: 0.15, gap: 3, throw: 0,
    },
  },
  // Half the speed: one kick, one snare, and chords cut short that go on in the echo.
  dub: {
    sixteenth: 0.08625, late: 0.004 / 0.08625, key: 0, harmony: wide,
    lead: "chord",
    kick: beat("9...............", "9.........5....."),
    snare: beat("........9.......", "........9.....2."),
    hat: beat("....6.......6...", "....6.......6.3."),
    ride: beat("................"),
    chord: beat("....8.......6...", "....8..........."),
    bass: under(wide, (root) => [[0, root, 5], [6, root, 2], [11, root + 7, 3]]),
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
      kick: 0.57, snare: 0.44, hat: 0.33, ride: 0, push: 1, bass: 0.295, fall: 0.7, pad: 0, keys: 1.32, solo: 0.13,
      low: 600, high: 2400, pump: 0.15, room: 0.32, seconds: 4.5, echo: 1, back: 0.72, gap: 3, throw: 0.35,
    },
  },
  // Chopped breaks at full tilt: snares that stutter, a bass of two saws beating against each other, and stabs.
  jungle: {
    sixteenth: 0.091, late: 0.03, key: 2, harmony: night,
    lead: "chord",
    kick: beat("9.8.......9.....", "9.8.......9.....", "9.8.......9..8..", "..9..8....9....."),
    snare: beat("....9..5.4..9..5", "....9..5.4..9..5", ".5..9..5.4....9.", ".4..9..5.4..9.68"),
    hat: beat("7.5.7.5.7.5.7.5."),
    ride: beat("................", "................", "................", "........7.7.7.7."),
    chord: beat("9..7............", "................", "9..7..7.........", "................"),
    bass: under(night, (root, bar) => (bar % 2 ? [[0, root, 3], [6, root + 12, 2, 0.8, true], [8, root, 6]] : [[0, root, 9], [10, root + 7, 2, 0.8, true], [12, root, 2]])),
    line: notes(128, [[8, 26, 2], [14, 22, 2], [40, 24, 2], [46, 19, 2], [72, 26, 2], [76, 24, 2], [80, 22, 2], [104, 17, 2], [110, 22, 2]]),
    kit: {
      kick: { from: 230, to: 63, drop: 0.01, ring: 0.085, click: 0.4, push: 2.2 },
      snare: { hz: 235, skin: 0.9, ring: 0.045, bright: 3000, snap: 0.06, wires: 2.1, air: 0.15 },
      hat: { hz: 7000, ring: 0.03, metal: 0.2 },
      ride: { hz: 7800, ring: 0.12, metal: 0.3 },
      keys: { bright: [1, 0.5, 0.36, 0.28, 0.23, 0.2, 0.17, 0.15, 0.13, 0.11, 0.1, 0.08], dull: [1, 0.4, 0.2, 0.1], edge: 0.12, fall: 0.12 },
      bell: { ratio: 1, bend: 1.4, edge: 0.2, fall: 0.35 },
    },
    over: [1, 0.6, 0.55, 0.45, 0.38, 0.3, 0.24, 0.18, 0.14, 0.1],
    desk: {
      kick: 0.47, snare: 0.33, hat: 0.22, ride: 0.16, push: 1.9, bass: 0.2, swell: 0.01, fall: 2.5, twin: 0.8, pad: 0.03, keys: 1.1, bell: 0.28,
      low: 600, high: 3800, pump: 0.25, room: 0.12, seconds: 1.3, echo: 0.35, back: 0.4, gap: 3, throw: 0,
    },
  },
  // Played by hand: one organ for the bass and the tune, whose small phrase stays where it is while the ground walks under it.
  garage: {
    sixteenth: 5455 / 48000, late: 0.3, key: 3, major: true, harmony: walk,
    lead: "line", hand: { late: 0.18, keys: [-3, -2, -1, 0, 1] },
    kick: beat(
      "9.........8.....", "9......6..8.....", "9.........8.....", "9.....5...8....4", "9.........8.....", "9......6..8.....", "9.........8..5..", "9......6........",
      "9.........8.....", "9......6..8.....", "9..5......8.....", "9.........8....4", "9.........8.....", "9......6..8..5..", "9.........8.....", "9......6..7.....",
    ),
    snare: beat(
      "....8.......9...", "....8.......8...", "....9.......8...", "....8.......9..4", "....8.......9...", "....9.......8...", "....8.......9...", "....8...........",
      "....8.......9...", "....9.......8...", "....8.......9...", "....8.......8.5.", "....9.......9...", "....8.......8...", "....8.......9...", "....8.....4.7.56",
    ),
    rim: beat(".......3.2.....4", ".2.......4......", ".......3.......3", ".........4.3....", ".......3.2.....4", ".2.......3.....2", ".......4.2......", ".........3......"),
    hat: beat(
      "..5...6...5...64", "..6..35...6...5.", "..5...6...5..36.", "..6...5...6.....", "..5...6...5...64", "..6...5.3.6...5.", "..5..36...5...6.", "..6...5.........",
      "..7...7.2.4...77", "..7..76...4...6.", "..6...7...4..76.", "..7...6...4...7.", "..7...7.2.4...77", "..7...6...4..77.", "..6..77...4...6.", "..7...6...4.....",
    ),
    ride: beat(
      ...Array(8).fill("................"),
      "...3..5b....4.5b", "...3..5.....4bb.", "...4..5b....3.6b", "......5b..4.b...", "...3..5b....4.5b", ".3.4..5.....4bb.", "...3..6b....4.5b", "......5b..5.b...",
    ),
    chord: notes(256, [ // laid down and held, then touched once more
      [0, 9], [11, 2], [16, 9], [28, 2], [32, 9], [43, 2], [48, 9], [57, 5], [64, 9], [75, 2], [80, 9], [92, 2], [96, 9], [107, 2], [112, 9], [121, 5],
      [128, 14], [144, 14], [160, 14], [176, 9], [185, 5], [192, 9], [203, 2], [208, 9], [220, 2], [224, 9], [235, 2], [240, 9], [249, 5],
    ].map(([at, long]) => [at, 0, long, long > 5 ? 0.85 : 0.6])),
    top: notes(64, [[2, 34, 1], [11, 27, 1, 0.9], [18, 34, 1], [21, 27, 1, 0.6], [27, 27, 1, 0.85], [34, 34, 1], [43, 27, 1, 0.9], [50, 34, 1], [53, 27, 1, 0.6], [59, 34, 1, 0.85]]),
    bass: under(walk, (root) => [[0, root, 1, 0.83]]),
    line: sung(
      "3:7' 6:7' 7:5 10:7' 13:3", "3:7' 6:7' 7:5 10:7' 13:3", "3:7' 6:7' 7:5 10:7' 13:3", "3:5' 6:5' 7:3 10:5' 13:2~",
      "3:7' 6:7' 7:5 9:5, 10:7' 13:3", "3:7' 6:7' 7:5 10:7' 13:3 14:3,", "2:7, 3:7' 6:7' 7:5 10:7' 13:3", "3:5' 6:5' 7:7 10:8' 13:7'~",
      "3:7' 6:7' 10:3", "3:7' 6:7' 7:5 10:3~", "3:7' 6:7' 10:3 13:5,", "3:5' 6:5' 7:3 10:2 13:-2, 14:0,",
      "3:7' 6:7' 7:5 10:7' 13:3", "3:7' 5:7, 6:7' 7:5 10:7' 13:3", "3:7'^ 6:7' 7:5 10:7' 13:3", "3:5' 6:5' 7:7 10:8' 13:7 14:5,",
    ),
    kit: {
      kick: { from: 77, to: 49, drop: 0.015, knock: 340, hold: 0.105, cut: 0.018, click: 0.35, push: 3.5 },
      snare: { by: "clap", hz: 1350, tail: 0.044, dark: 7700, push: 1.8 },
      rim: { by: "clap", hz: 990, tail: 0.016, dark: 4200, push: 1.3 },
      hat: { by: "tick", hz: 7250, ring: 0.067, dark: 12000, long: 0.18 },
      tip: { by: "tick", hz: 7250, ring: 0.014, dark: 10800 },
      shake: { by: "tick", hz: 5750, ring: 0.02, dark: 10500, soft: 0.007 },
      ride: { by: "palm", hz: 281, slap: 0.4, ring: 0.06 },
      palm: { by: "palm", hz: 187, slap: 0.12, ring: 0.11 },
      organ: { pipes: [[1, 0, 8, 0.011], [2, -2.2, 44, 0.02], [3, -1.9, 42, 0.02], [6, 3, 58, 0.012]] },
      keys: { by: "tines", bright: 0.68, fall: 0.55 },
      top: { by: "tines", bright: 0.66, fall: 0.55 },
    },
    over: [1],
    desk: {
      kick: 0.52, snare: 0.313, rim: 0.28, hat: 0.2, shake: 0.059, ride: 0.134, palm: 0.145, push: 2.15, bass: 0, organ: 0.79, fall: 0.2, pad: 0, keys: 0.122, top: 0.043, fill: 0, crash: 0,
      low: 1400, high: 7000, pump: 0.3, room: 0.34, seconds: 1.4, echo: 0.34, back: 0.52, gap: 3, throw: 1,
    },
  },
  // Machines: a kick that booms, hats like a clock, a square bass in octaves and a melody that never breathes.
  electro: {
    sixteenth: 0.12, late: 0, key: 3, harmony: blocks,
    lead: "line",
    kick: beat("9..8......7..8..", "9..8..8...7....."),
    snare: beat("....9.....5.9...", "....9..5....9.6."),
    hat: beat("8486848684868486"),
    ride: beat("..............7."),
    chord: beat("9..9............", "................"),
    bass: under(blocks, (root) => [[0, root, 1], [2, root, 1, 0.7], [3, root + 12, 1, 0.8], [6, root, 1], [7, root, 1, 0.7], [9, root + 12, 1, 0.8], [11, root, 1], [13, root + 12, 1, 0.7], [14, root, 1, 0.9]]),
    line: notes(48, [
      [0, 12, 1], [1, 24, 1, 0.6], [2, 19, 1, 0.7], [4, 15, 1], [5, 24, 1, 0.6], [7, 19, 1, 0.8], [8, 12, 1], [10, 22, 1, 0.8], [11, 19, 1, 0.6], [13, 15, 1, 0.9], [14, 12, 1, 0.6],
      [16, 12, 1], [17, 24, 1, 0.6], [18, 19, 1, 0.7], [20, 15, 1], [21, 24, 1, 0.6], [23, 19, 1, 0.8], [24, 10, 1], [26, 22, 1, 0.8], [27, 17, 1, 0.6], [29, 15, 1, 0.9], [30, 10, 1, 0.6],
      [32, 12, 1], [34, 24, 1, 0.7], [36, 26, 1], [37, 24, 1, 0.6], [39, 19, 1, 0.8], [40, 22, 1], [42, 19, 1, 0.7], [44, 15, 1], [46, 10, 1, 0.8],
    ]),
    kit: {
      kick: { from: 130, to: 49, drop: 0.02, ring: 0.3, click: 0.2, push: 1.3 },
      snare: { hz: 180, skin: 0.8, ring: 0.06, bright: 1900, snap: 0.09, wires: 1.9, air: 0.2 },
      hat: { hz: 9500, ring: 0.01, metal: 0.5 },
      ride: { hz: 8200, ring: 0.09, metal: 0.6 },
      keys: { bright: [1, 0.55, 0.4, 0.33, 0.28, 0.22, 0.2, 0.17, 0.14, 0.12], dull: [1, 0.5, 0.3, 0.2, 0.1], edge: 0.08, fall: 0.07 },
      bell: { ratio: 2, bend: 1.3, edge: 0.3, fall: 0.07 },
    },
    over: [1, 0, 0.45, 0, 0.3, 0, 0.2, 0, 0.14, 0, 0.1],
    desk: {
      kick: 0.44, snare: 0.32, hat: 0.42, ride: 0.2, push: 1.5, bass: 0.3, fall: 0.13, pad: 0, keys: 0.6, bell: 0.36,
      low: 1200, high: 4200, pump: 0.2, room: 0.05, seconds: 0.4, echo: 0.22, back: 0.3, gap: 3, throw: 0,
    },
  },
  // A broken kick driven until it growls, a floor that rumbles between its strokes, and one bent wire going round in fives.
  techno: {
    sixteenth: 0.107, late: 0, key: -1, harmony: hung,
    lead: "line",
    kick: beat("9..9..8...9..8..", "9..9..8...9.8..7"),
    snare: beat("............7...", "....3.......7..."),
    hat: beat("4.8.4.8.4.8.4.8."),
    ride: beat("................", "................", "................", "..6...6...6...6."),
    chord: beat("................", ".....8.........."),
    bass: notes(16, [[1, -12, 1, 0.7], [2, -12, 1, 0.9], [4, -12, 1, 0.7], [5, -12, 1, 0.9], [7, -12, 1, 0.7], [8, -12, 1, 1], [9, -12, 1, 0.7], [11, -12, 1, 0.7], [12, -9, 1, 1], [14, -12, 1, 0.7], [15, -14, 1, 0.9]]),
    line: notes(20, [[0, 7, 1], [3, 7, 1, 0.5], [5, 10, 1, 0.8], [8, 7, 1, 0.5], [10, 15, 1], [13, 7, 1, 0.5], [15, 5, 1, 0.8], [18, 10, 1, 0.5]]),
    kit: {
      kick: { from: 320, to: 51, drop: 0.017, ring: 0.16, click: 0.5, push: 5 },
      snare: { hz: 260, skin: 0.4, ring: 0.03, bright: 1400, snap: 0.07, wires: 3.4, air: 0.2, hands: 4 },
      hat: { hz: 7400, ring: 0.03, metal: 0.8 },
      ride: { hz: 6600, ring: 0.14, metal: 1 },
      keys: { bright: [1, 0.8, 0.7, 0.55, 0.45, 0.4, 0.3, 0.25, 0.2], dull: [1, 0.4, 0.15], edge: 0.05, fall: 0.08 },
      bell: { ratio: 1.41, bend: 2.6, edge: 0.035, fall: 0.07 },
    },
    over: [1, 0.3, 0.12],
    desk: {
      kick: 0.47, snare: 0.45, hat: 0.55, ride: 0.4, push: 2.8, bass: 0.5, fall: 0.09, pad: 0, keys: 1.0, bell: 0.56,
      low: 350, high: 4200, pump: 0.85, room: 0.2, seconds: 2.4, echo: 0.6, back: 0.6, gap: 3, throw: 0.2,
    },
  },
  // Hardly any drums: a heart, a knock far away, and glass bells over chords that take their time.
  ambient: {
    sixteenth: 0.156, late: 0, key: 5, harmony: slow,
    lead: "chord",
    kick: beat("8...............", "8.5............."),
    snare: beat("................", "..........7....."),
    hat: beat("......7.....4...", "....4.....7....."),
    ride: beat("................"),
    chord: beat("8...............", "................"),
    bass: under(slow, (root, bar) => (bar % 2 ? [[4, root + 7, 9, 0.7]] : [[0, root, 18]])),
    line: notes(52, [[2, 19, 4], [7, 24, 4, 0.7], [13, 22, 5], [21, 26, 5, 0.8], [27, 15, 4], [34, 19, 3, 0.7], [38, 24, 6], [46, 17, 4, 0.8]]),
    kit: {
      kick: { from: 40, to: 52, drop: 0.03, ring: 0.2, click: 0, push: 1 },
      snare: { hz: 410, skin: 1, ring: 0.05, bright: 1600, snap: 0.03, wires: 0.4, air: 0.02 },
      hat: { hz: 5600, ring: 0.05, metal: 0 },
      ride: { hz: 5600, ring: 0.2, metal: 0 },
      keys: { bright: [1, 0.3, 0.12, 0.06], dull: [1, 0.12], edge: 0.4, fall: 0.6 },
      bell: { ratio: 3.5, bend: 0.9, edge: 0.16, fall: 0.7 },
    },
    over: [1, 0.35, 0.12, 0.05],
    desk: {
      kick: 0.3, snare: 0.17, hat: 0.1, ride: 0, push: 1, bass: 0.17, swell: 0.25, fall: 6, pad: 0.044, keys: 0.26, bell: 0.17, fill: 0, crash: 0,
      low: 500, high: 2400, pump: 0, room: 0.42, seconds: 6, echo: 0.8, back: 0.66, gap: 3, throw: 0.5,
    },
  },
};
// What a desk does not mention is not there. Only the clean start of a bass note, the fill before a passage and the cymbal after it go without saying.
for (const [name, mix] of Object.entries(mixes)) {
  Object.assign(mix, { name, desk: { swell: 0.004, twin: 0, acid: 0, solo: 0, bell: 0, fill: 1, crash: 0.12, ...mix.desk } });
}

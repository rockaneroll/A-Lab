// The page as a score. It holds which note stands in which cell, reads them in
// order and lets sound change how they are written. At rest every head lies on one
// line and nothing is out of place. Struck sound cuts hard, on the frame, and each
// part then goes home by chance, thirty times a second. The first time, and whenever
// someone comes back, the notes fall onto empty staves, in time with the band.
import { RESET, TICK } from "../../experiments/waveless/jitter.js";
import { SIXTEENTH } from "../../experiments/waveless/score.js";
import { BAR, STEM, lay, marks, ways, write } from "./engrave.js";

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19]; // semitones, minor pentatonic
const BEATS = 16; // a staff is read in one bar of sixteenths
const STAY = 0.02; // how likely what the band has read goes home at every tick, much later than the rest
const STAFF = -0.9; // the tone of everything printed on the paper before the notes
const PACE = 1 / SIXTEENTH; // sixteenths a second while no band is there to count them
const RULING = 0.8; // seconds it takes to rule the paper

export function score(gene, toss = Math.random) {
  const some = (list) => list[Math.floor(toss() * list.length)];
  const list = marks();
  let grid = null, clock = 0, tick = 0, still = 0, wave = gene.start, swell = 0;
  let now, want, due; // the group in every cell, the group that is to stand there, and when
  let lit, kept, near; // how brightly a note rings, how a group was heard, how lately a staff was read
  let ends = []; // the first and the last note of every staff
  let shift, limb = [null, null, null], struck = { every: 0, from: 0, load: 0 }, way = -1, head = null;
  let beat = 0, last = null; // sixteenths gone by, and where the band was when they were last counted
  let air = new Map(); // the groups off their staves: { r, from, to, path }, two moments and the way between them
  let ruled = 1; // how far the paper is ruled, 0 to 1

  /** How high the melody stands in a cell, 0 to 1. */
  const height = (c, r) => 0.5 + 0.5 * Math.sin(c * gene.run + r * gene.climb + wave + gene.bend * Math.sin(c * 0.07 + r * 0.35 + wave * 0.6));
  const tune = (c, r) => 12 + SCALE[Math.min(8, Math.floor(height(c, r) * 9))] + (r < grid.bands / 3 ? 12 : 0);

  /** Where sixteenth n is read: a staff, and a stretch of columns in it. */
  function place(n) {
    const r = Math.floor(n / BEATS) % grid.bands, [first, last] = ends[r];
    if (first < 0) return null;
    const wide = (last - first + 1) / BEATS, from = Math.round(first + (n % BEATS) * wide);
    return { r, from, to: Math.max(from + 1, Math.round(first + ((n % BEATS) + 1) * wide)) };
  }
  /** Leaves the group in a cell written another way. */
  function keep(r, c, to) {
    const group = r >= 0 && r < grid.bands && want[r * grid.columns + c];
    if (group) kept[r * grid.columns + group.from] = to;
  }

  function strike({ kick, clap, hat, bass }, loud) {
    const { bands } = grid;
    if (kick) { // whole staves jump aside
      let next; do next = Math.floor(toss() * 5); while (next === way);
      way = next;
      const far = some([1, 2, 3, 4, 6]), cut = Math.floor(toss() * bands);
      for (let r = 0; r < bands; r++) shift[r] = Math.round([r % 2 ? far : -far, ((r - bands / 2) * far) / 5, (r >> 1) % 2 ? far : -far, (toss() * 2 - 1) * far * 1.4, r < cut ? -far : far][way]);
    }
    if (clap && loud) { // both legs, the bar or all of it change their notation
      const to = some(ways.slice(1));
      for (const i of some([[0, 1], [2], [0, 1, 2]])) limb[i] = to;
    }
    if (hat || clap) { // every few groups grow heavy, or dim
      const every = 3 + Math.floor(toss() * 4);
      struck = { every, from: Math.floor(toss() * every), load: hat ? 0.9 : -1 };
    }
    const to = kick ? "cluster" : clap && loud ? "struck" : bass ? "roll" : clap ? "slur" : null;
    if (head && to) keep(head.r, head.from, to);
  }

  /** The figure that is to stand on the page, and where each staff of it begins and ends. */
  function set(figure) {
    const { columns, bands } = grid;
    want = lay(grid, figure);
    ends = Array.from({ length: bands }, (_, r) => {
      const row = want.slice(r * columns, (r + 1) * columns);
      return [row.findIndex(Boolean), row.findLastIndex(Boolean)];
    });
    still = 0;
  }
  /** Every group on the page, with its staff. */
  const groups = () => new Map(now.flatMap((group, i) => (group ? [[group, Math.floor(i / grid.columns)]] : [])));

  /** What has come down rings, and what has fallen off the page is gone. */
  function land() {
    for (const [group, { r, to, off }] of air) {
      if (beat < to) continue;
      air.delete(group);
      const from = r * grid.columns + group.from;
      for (let i = from; now[i] === group && group; i++) {
        if (off) now[i] = null;
        else lit[i] = 1;
      }
      if (!off) near[r] = 1;
    }
  }

  /** One tick: what is out of place goes home by chance. */
  function settle(playing) {
    for (let r = 0; r < shift.length; r++) if (shift[r] && toss() < RESET) shift[r] = 0;
    for (const part of [[0, 1], [2]]) if (toss() < RESET) for (const i of part) limb[i] = null;
    if (struck.every && toss() < RESET) struck.every = 0;
    for (let i = 0; i < kept.length; i++) if (kept[i]) { still = 0; if (toss() < (playing ? STAY : RESET / 4)) kept[i] = null; }
    for (let i = 0; i < now.length; i++) if (now[i] !== want[i] && clock >= due[i]) { now[i] = want[i]; still = 0; }
  }

  function draw() {
    list.clear();
    const { width, height: tall, columns, bands, column, band } = grid, foot = (bands - 0.25) * band, space = band / 8;
    // The staves are ruled from the left, one after the other, and the bar lines as the ruler passes them.
    const drawn = (from) => { const t = Math.min(1, Math.max(0, 1.6 * ruled - 0.6 * from)); return 1 - (1 - t) ** 3; };
    for (let r = 0; r < bands; r++) for (let i = -2; i < 3; i++) list.put(BAR, 0, (r + 0.5) * band + i * space, width * drawn(r / bands), (r + 0.5) * band + i * space, 1, STAFF);
    for (const [x, w] of [[0.5, 1], [width / 4, 1], [width / 2, 1], [(3 * width) / 4, 1], [width - 1.5 * space, 1], [width - 0.35 * space, 0.7 * space]]) list.put(STEM, x, 2 * space, 0, 2 * space + (foot - 2 * space) * drawn(x / width), w, STAFF);
    for (let r = 0; r < bands; r++) for (let c = 0; c < columns; ) {
      const group = now[r * columns + c], notes = [];
      if (!group) { c++; continue; }
      const flight = air.get(group), aside = flight ? 0 : shift[r];
      const y = r * band + (flight ? flight.path(Math.min(1, Math.max(0, (beat - flight.from) / (flight.to - flight.from)))) * tall : 0);
      for (; c < columns && now[r * columns + c] === group; c++) {
        const x = (c + 0.5 + aside) * column, glow = lit[r * columns + c];
        if (x > space && x < width - 2.2 * space) notes.push({ x, lit: glow, rise: height(c, r) * Math.min(1, Math.max(near[r], glow, 0.6 * swell)) });
      }
      if (!notes.length || y < -band || y > tall) continue; // pushed off the paper, or not on it yet
      const load = struck.every && ((group.from >> 2) + r) % struck.every === struck.from ? struck.load : 0;
      write(list, limb[group.limb] ?? kept[r * columns + group.from] ?? "beamed", notes, {
        y0: y, y1: y + band, space, column, beams: gene.beams, tone: load < 0 ? 0.45 : 1, load: Math.max(0, load) + 0.5 * swell,
      });
    }
    if (head && head.age < 0.1) list.put(STEM, ((head.from + head.to) / 2) * column, head.r * band - space, 0, (head.r + 1) * band + space, 0.5 * space, 1);
  }

  return {
    list,
    get grid() { return grid; },
    /** Rules the paper anew: { width, height, columns, bands, column, band }, in pixels. Nothing is written on it yet. */
    rule(next) {
      const count = next.columns * next.bands;
      grid = next;
      [now, want, kept] = [0, 0, 0].map(() => Array(count).fill(null));
      [due, lit] = [new Float64Array(count), new Float32Array(count)];
      [near, shift] = [new Float32Array(next.bands), new Float32Array(next.bands)];
      ends = Array(next.bands).fill([-1, -1]);
      air = new Map();
    },
    /** The paper is bare, and is ruled before the eyes of the reader. */
    bare() { ruled = 0; still = 0; },
    /** Writes another figure from the left, a whole group at a time, in so many seconds. */
    spell(figure, seconds) {
      const { columns } = grid, when = new Map();
      set(figure);
      want.forEach((group, i) => {
        const turn = group ?? now[i];
        if (!when.has(turn)) when.set(turn, clock + seconds * ((0.8 * (i % columns)) / columns + 0.2 * toss()));
        due[i] = when.get(turn);
      });
    },
    /**
     * Lets a figure fall onto the staves in time with the band, from the foot up, and its top lands on a strong beat:
     * the first of the next bar when the band has just begun. What stands on the page already leaps up first.
     */
    drop(figure, heard) {
      const leap = now.some(Boolean), step = heard.playing ? heard.beat : 0, first = beat - (step % 1);
      set(figure);
      now = want.slice();
      kept.fill(null);
      const all = groups(), staves = [...new Set(all.values())].sort((a, b) => b - a);
      const last = 16 - (Math.floor(step) % 8); // 9 to 16 sixteenths from now
      air = new Map([...all].map(([group, r]) => {
        const to = first + 1 + Math.round((staves.indexOf(r) * (last - 1)) / Math.max(1, staves.length - 1)), long = to - beat;
        if (leap) return [group, { r, from: beat, to, path: (t) => -4 * t * (1 - t) * 1.1 * (long / 16) ** 2 }];
        const above = (r + 1.2) / grid.bands;
        return [group, { r, from: Math.max(beat, to - (3 + 5 * toss()) * Math.sqrt(above)), to, path: (t) => -above * (1 - t * t) }];
      }));
    },
    /** Lets everything fall off the page, from the foot up. */
    shed() {
      set(() => -1);
      const all = groups(), { bands } = grid;
      air = new Map([...all].map(([group, r]) => {
        const from = beat + 1.2 * (1 - r / bands) + 0.8 * toss();
        return [group, { r, from, to: from + 3.4 * Math.sqrt(1 - r / bands), off: true, path: (t) => (1 - r / bands) * t * t }];
      }));
      now = now.slice();
      due.fill(Infinity); // until then they stay as they are
    },
    /** Whether the notes at this height of the page, 0 to 1, have still to land. */
    waits(share) {
      const r = Math.floor(share * grid.bands);
      for (const flight of air.values()) if (flight.r === r) return true;
      return false;
    },
    /** What sixteenth n reads off the page, in semitones, or null for a rest. */
    read(n) {
      const at = grid && place(n);
      if (!at) return null;
      const c = Math.min((at.from + at.to) >> 1, grid.columns - 1);
      // The beams mean what they say: two are played half as fast as three, and three take a breath in every group.
      return !want[at.r * grid.columns + c] || (gene.beams === 2 ? n % 2 : n % 4 === 3) ? null : tune(c, at.r);
    },
    /** A hand on the page. Answers the note under it if it is a new one. A press rewrites what is around it. */
    touch(x, y, press) {
      if (!grid) return null;
      const { columns, bands } = grid, r = Math.floor(y / grid.band), c = Math.floor(x / grid.column) - (shift[r] ?? 0), i = r * columns + c;
      if (r < 0 || r >= bands || c < 0 || c >= columns || !now[i] || air.has(now[i]) || (lit[i] > 0.6 && !press)) return null;
      for (const [k, light] of [[0, 1], [-1, 0.5], [1, 0.5]]) if (now[i + k]) lit[i + k] = Math.max(lit[i + k], light);
      if (press) for (const [down, along] of [[0, 0], [0, -4], [0, 4], [-1, 0], [1, 0]]) keep(r + down, Math.min(columns - 1, Math.max(0, c + along)), some(ways.slice(1)));
      still = 0;
      return tune(c, r);
    },
    /** Moves everything on by dt seconds. `heard` is what an ear() says. With `calm` nothing jumps. */
    update(dt, heard, calm) {
      clock += dt;
      const on = heard.playing && !calm;
      beat += on && last !== null && heard.beat >= last ? Math.min(2, heard.beat - last) : dt * PACE;
      last = on ? heard.beat : null;
      if (ruled < 1) ruled = calm ? 1 : Math.min(1, ruled + dt / RULING);
      if (air.size) land();
      still = on || air.size || ruled < 1 ? 0 : still + dt;
      if (on) {
        const at = air.size ? null : place(heard.step); // nothing is read before it is written
        head = at && { ...at, age: head?.step === heard.step ? head.age + dt : 0, step: heard.step };
        if (head?.age === 0) { near[head.r] = 1; lit.fill(1, head.r * grid.columns + head.from, head.r * grid.columns + head.to); }
        strike(heard.struck, heard.clap > 0.5);
      } else head = null;
      for (tick += dt; tick >= TICK; tick -= TICK) settle(on);
      swell += ((on ? heard.bass : 0) - swell) * (1 - Math.exp(-dt * 14));
      if (on) wave += dt * (0.5 + 5 * heard.line);
      for (let i = 0; i < lit.length; i++) lit[i] = lit[i] < 0.02 ? 0 : lit[i] * Math.exp(-dt / 0.12);
      for (let r = 0; r < near.length; r++) near[r] = near[r] < 0.01 ? 0 : near[r] * Math.exp(-dt / 0.5);
      if (still < 2.5) draw(); // after that nothing moves, and the last drawing stands
    },
  };
}

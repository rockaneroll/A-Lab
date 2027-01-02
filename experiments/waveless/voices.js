// Every sound is made here from sines, saws and noise. What is struck is made once, as two channels of samples.
const TAU = Math.PI * 2;
/** Semitones counted from A2, 110 Hz. */
export const pitch = (semitones) => 110 * 2 ** (semitones / 12);

const pair = (seconds, rate) => [0, 1].map(() => new Float32Array(Math.ceil(seconds * rate)));

export function noise(seed) {
  let s = seed;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) | 0) / 2147483648;
}

const fill = (out, rate, at) => {
  out.forEach((side, c) => { for (let i = 0; i < side.length; i++) side[i] = at(i / rate, c); });
  return out;
};

/** Brings the loudest moment to 1, so that a level in the mix means the same for every sound, and lands the end softly. */
function trim(out) {
  let peak = 0;
  for (const side of out) for (const v of side) peak = Math.max(peak, Math.abs(v));
  const { length } = out[0], tail = Math.min(length, Math.ceil(length / 12));
  for (const side of out) for (let i = 0; i < length; i++) side[i] *= Math.min(1, (length - i) / tail) / peak;
  return out;
}

/** One turn of a wave with these partials, to be read at any pitch. */
export const wave = (partials) => Float32Array.from({ length: 2049 }, (_, i) => partials.reduce((sum, level, k) => sum + level * Math.sin((TAU * (k + 1) * i) / 2048), 0));
export function read(table, phase) {
  const x = phase * 2048, i = x | 0;
  return table[i] + (table[i + 1] - table[i]) * (x - i);
}

/** A saw wave with its corner rounded, so it does not whistle. `d` is how far the phase moves in one sample. */
export function saw(phase, d) {
  const corner = phase < d ? 2 * (phase / d) - (phase / d) ** 2 - 1 : phase > 1 - d ? ((phase - 1) / d) ** 2 + (2 * (phase - 1)) / d + 1 : 0;
  return 2 * phase - 1 - corner;
}

/**
 * A sine that falls from `from` + `to` hertz to `to`, with a click on the front. `push` makes it heard on a phone. It rings
 * out after `ring`, or stands level for `hold` seconds and is cut off within `cut`. `knock` is how much higher it starts.
 */
export function kick(rate, { from, to, drop, ring, hold, cut, knock = 0, click, push }) {
  let angle = 0;
  const mono = new Float32Array(Math.ceil((cut ? hold + cut + 0.01 : ring * 2.6) * rate)), next = noise(3);
  const shape = (t) => (!cut ? Math.exp(-((t / ring) ** 2)) : (1 - 0.18 * Math.min(1, t / hold)) * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (t - hold) / cut)))));
  for (let i = 0; i < mono.length; i++) {
    const t = i / rate;
    angle += (TAU * (to + from * Math.exp(-t / drop) + knock * Math.exp(-t / 0.0035))) / rate;
    const body = Math.sin(angle) * Math.min(1, t / 0.0008) * shape(t);
    mono[i] = Math.tanh(push * body) + click * next() * Math.exp(-t / 0.002);
  }
  return trim([mono, mono]);
}

/** Noise through a filter that keeps the band around `hz`, or with `high` everything above it. */
function filtered(out, rate, { hz, q, high, shape, seed }) {
  const f = 2 * Math.sin((Math.PI * Math.min(hz, rate / 6.5)) / rate);
  out.forEach((side, c) => {
    const next = noise(seed + c * 31);
    let low = 0, band = 0;
    for (let i = 0; i < side.length; i++) {
      const top = next() - low - band / q;
      band += f * top; low += f * band;
      side[i] = (high ? top : band) * shape(i / rate);
    }
  });
  return out;
}

/** A skin tuned to `hz` that rings for `ring`, and wires that rattle for `snap` around `bright` hertz, with `air` above. `hands` of them clap first. */
export function snare(rate, { hz, skin, ring, bright, snap, wires, air, hands = 0 }) {
  const seconds = Math.max(ring, snap) * 6 + hands * 0.011;
  const rattle = (t) => {
    const late = t - hands * 0.011;
    return late < 0 ? Math.exp(-(t % 0.011) / 0.004) : Math.exp(-late / snap) + 0.12 * Math.exp(-late / (snap * 1.7));
  };
  const mids = filtered(pair(seconds, rate), rate, { hz: bright, q: 0.7, seed: 21, shape: rattle });
  const top = filtered(pair(seconds, rate), rate, { hz: bright * 2.6, q: 0.8, high: true, seed: 57, shape: rattle });
  let angle = 0, angle2 = 0;
  const body = mids[0].map((_, i) => {
    const t = i / rate, bend = 1 + 0.5 * Math.exp(-t / 0.008);
    angle += (TAU * hz * bend) / rate;
    angle2 += (TAU * hz * 1.72 * bend) / rate;
    return (Math.sin(angle) + 0.5 * Math.sin(angle2) * Math.exp(-t / (ring * 0.6))) * Math.min(1, t / 0.0006) * Math.exp(-t / ring);
  });
  return trim(mids.map((side, c) => side.map((v, i) => Math.tanh(1.4 * (skin * body[i] + wires * (0.6 * v + 0.4 * mids[1 - c][i]) + air * top[c][i])))));
}

/** Six square waves that share no common pitch, which is what a cymbal is, plus the air around `hz`. */
export function hat(rate, { hz, ring, metal }) {
  const air = filtered(pair(ring * 5, rate), rate, { hz, q: 1.1, seed: 40, shape: (t) => Math.min(1, t / 0.0006) * Math.exp(-t / ring) });
  let low = 0, was = 0;
  const bell = air[0].map((_, i) => {
    let v = 0;
    for (const tone of [2057, 2944, 3558, 4660, 5641, 7101]) v += ((i * tone) / rate) % 1 < 0.5 ? 1 : -1;
    low = 0.32 * (low + v - was); was = v; // keeps only the top
    return low * Math.exp(-i / rate / (ring * 0.8));
  });
  return trim(air.map((side) => side.map((v, i) => v + bell[i] * metal)));
}

/** A filter of the second order: lets through what is below `hz`, what is above it, or what is around it. */
function pass(what, hz, q, rate) {
  const turn = (TAU * Math.min(hz, 0.45 * rate)) / rate, c = Math.cos(turn), a = Math.sin(turn) / (2 * q);
  const [b0, b1, b2] = { below: [(1 - c) / 2, 1 - c, (1 - c) / 2], above: [(1 + c) / 2, -1 - c, (1 + c) / 2], around: [a, 0, -a] }[what].map((v) => v / (1 + a));
  const a1 = (-2 * c) / (1 + a), a2 = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

// What hands strike comes in several takes, each a little off the others, so that no two in a row are the same.
const off = (take) => { const next = noise(take * 7919 + 11); for (let i = 0; i < 9; i++) next(); return (value, by) => value * (1 + by * next()); };

/** Hands that meet in three quick bursts, and the room's answer, gone after `tail`. */
export function clap(rate, [take], { hz, tail, dark, push }) {
  const near = off(take), ring = near(tail, 0.14), [tone, top] = [near(hz, 0.05), near(dark, 0.08)], out = pair(ring * 5 + 0.03, rate);
  out.forEach((side, c) => {
    const own = noise(91 + c * 77), both = noise(17), filters = [pass("around", tone, 0.55, rate), pass("above", 480, 0.7, rate), pass("below", top, 0.7, rate)];
    for (let i = 0; i < side.length; i++) {
      const t = i / rate, last = t - 0.0118;
      const loud = last >= 0 ? 0.8 * Math.exp(-last / ring) + 0.4 * Math.exp(-last / 0.006) : 0.9 * Math.exp(-(t >= 0.0052 ? t - 0.0052 : t) / 0.003);
      side[i] = Math.tanh(push * filters.reduce((v, filter) => filter(v), (0.65 * both() + 0.5 * own()) * loud));
    }
  });
  return trim(out);
}

/** A stroke of air between `hz` and `dark`: a hat, or with a `soft` front the grains in a shaker. Shut after `long`. */
export function tick(rate, [take], { hz, ring, dark, soft = 0.0003, long = ring * 6 }) {
  const near = off(take), [low, high, gone] = [near(hz, 0.05), near(dark, 0.06), near(ring, 0.12)], out = pair(long, rate);
  out.forEach((side, c) => {
    const next = noise(take * 977 + 300 + c), above = pass("above", low, 0.8, rate), below = pass("below", high, 0.7, rate);
    for (let i = 0; i < side.length; i++) {
      const t = i / rate;
      side[i] = 1.4 * below(above(next())) * Math.min(1, t / soft, (long - t) / 0.005) * Math.exp(-t / gone);
    }
  });
  return out;
}

/** A palm on a skin tuned to `hz`. `slap` is how much of it is the palm and how little the note. */
export function palm(rate, [take], { hz, slap, ring }) {
  const tone = off(take)(hz, 0.015), next = noise(take * 311 + 9), around = pass("around", 1500, 0.8, rate), mono = new Float32Array(Math.ceil(ring * 5 * rate));
  let angle = 0;
  for (let i = 0; i < mono.length; i++) {
    const t = i / rate;
    angle += (TAU * tone * (1 + 0.12 * Math.exp(-t / 0.012))) / rate;
    const note = Math.sin(angle) * Math.exp(-t / ring) + 0.3 * Math.sin(1.59 * angle) * Math.exp(-t / ring / 0.35);
    mono[i] = 0.7 * Math.min(1, t / 0.0008) * ((1 - slap) * note + (0.4 + 2.4 * slap) * around(next()) * Math.exp(-t / 0.011));
  }
  return [mono, mono];
}

/**
 * One key of an organ, struck and let go after `held` thousandths of a second. Each of its `pipes` says how many times the
 * lowest it swings, how loud it is, how much of that it loses in a second, both in dB, and how soon it stops. The lowest
 * stands an octave under the written note. The highest, as loud as any, goes first, and with it the edge of the sound.
 */
export function organ(rate, [note, held], { pipes }) {
  const hz = pitch(note) / 2, long = held / 1000, mono = new Float32Array(Math.ceil((long + 0.13) * rate)), loud = (db) => 10 ** (db / 20), next = noise(note * 131 + held);
  const set = pipes.map(([turns, level, loss, stop]) => ({ turns, level: loud(level), loss: (loss * Math.LN10) / 20, stop, set: turns === 1 ? 0.006 : 0.003 }));
  const top = pipes.at(-1)[0];
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < mono.length; i++) {
    const t = i / rate, past = Math.max(0, t - long);
    let v = 0;
    for (const { turns, level, loss, stop, set: on } of set) {
      const angle = TAU * turns * hz * t, front = t < on ? 0.5 - 0.5 * Math.cos((Math.PI * t) / on) : 1;
      let wave = Math.sin(angle);
      if (turns === top) { const edge = Math.exp(-5.2 * t - 57 * past); wave += edge * (0.0447 * Math.sin(3 * angle + 0.5) + 0.0056 * edge * Math.sin(5 * angle)); }
      if (turns === 3) wave += 0.0224 * Math.sin(3 * angle);
      v += level * Math.exp(-loss * t - (past / stop) ** 1.3) * front * wave;
    }
    a += (next() - a) * 0.1; c += (a - c) * 0.1; b += (c - b) * 0.05; // the contact under the key
    mono[i] = 0.22 * (v + 0.36 * (c - b) * Math.min(1, t / 0.0005) * Math.exp(-t / 0.005));
  }
  return [mono, mono];
}

/** Struck bars of metal, from left to right, one finger after the other, damped after `held` thousandths of a second. `bright` at the strike, soft after. */
export function tines(rate, struck, { bright, fall }) {
  const notes = struck.slice(0, -1), long = struck.at(-1) / 1000, out = pair(long + 0.55, rate), fingers = [0.9, 0.8, 0.85, 1];
  notes.forEach((note, k) => {
    const hz = pitch(note) * (1 + 0.0011 * Math.sin(note * 12.9 + k)), from = Math.round(k * 0.007 * rate), side = notes.length > 1 ? k * 0.18 - 0.27 : 0;
    for (let i = from; i < out[0].length; i++) {
      const t = (i - from) / rate, angle = TAU * hz * t, loud = Math.min(1, t / 0.004) * Math.exp(-t / fall - Math.max(0, t - long) / 0.09);
      const v = fingers[k] * loud * (Math.sin(angle + bright * Math.exp(-t / 0.2) * Math.sin(angle)) + 0.12 * Math.sin(2.001 * angle) + 0.055 * Math.exp(-t / 0.05) * Math.sin(7.02 * angle));
      out[0][i] += v * Math.min(1, 1 - side);
      out[1][i] += v * Math.min(1, 1 + side);
    }
  });
  return out;
}

/** A small struck stone: a sine, a partial at 2.76 that dies fast, and a knock. */
export const pluck = (rate, semitones) => {
  const hz = pitch(semitones);
  return fill(pair(0.5, rate), rate, (t) => Math.min(1, t / 0.001, (0.5 - t) / 0.1) * (Math.sin(TAU * hz * t + 0.9 * Math.sin(TAU * hz * 2.76 * t) * Math.exp(-t / 0.018)) * Math.exp(-t / 0.11) + 0.18 * Math.sin(TAU * hz * 2.76 * t) * Math.exp(-t / 0.03)));
};

/** A bell, a string or a bent wire: a sine that shakes another one, `ratio` times as fast and by `bend`, hardest in the first `edge` seconds. Gone after `fall`. */
export function bell(rate, [note], { ratio, bend, edge, fall }) {
  return trim(fill(pair(fall * 5, rate), rate, (t, side) => {
    const angle = TAU * pitch(note + (side ? 0.04 : -0.04)) * t;
    return Math.min(1, t / 0.0015) * Math.exp(-t / fall) * Math.sin(angle + bend * Math.exp(-t / edge) * Math.sin(ratio * angle));
  }));
}

/** A chord struck on keys: bright for `edge` seconds, then dull, and gone after `fall`. A little apart on the two sides. */
export function keys(rate, notes, { bright, dull, edge, fall }) {
  const out = pair(fall * 4.5, rate), [sharp, soft] = [wave(bright), wave(dull)];
  notes.forEach((note, i) => out.forEach((_, side) => {
    const d = pitch(note + (side ? 0.05 : -0.05)) / rate;
    let phase = (i * 0.37 + side * 0.21) % 1;
    for (let j = 0; j < out[0].length; j++) {
      const t = j / rate, blunt = read(soft, phase), v = blunt + (read(sharp, phase) - blunt) * Math.exp(-t / edge);
      phase = (phase + d) % 1;
      const at = v * Math.min(1, t / 0.002) * Math.exp(-t / fall);
      out[side][j] += at;
      out[1 - side][j] += at * 0.35;
    }
  }));
  return trim(out);
}

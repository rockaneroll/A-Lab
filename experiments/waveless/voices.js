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

/** A sine that falls from `from` + `to` hertz to `to`, with a click on the front. `push` makes it heard on a phone. */
export function kick(rate, { from, to, drop, ring, click, push }) {
  let angle = 0;
  const mono = new Float32Array(Math.ceil(ring * 2.6 * rate)), next = noise(3);
  for (let i = 0; i < mono.length; i++) {
    const t = i / rate;
    angle += (TAU * (to + from * Math.exp(-t / drop))) / rate;
    const body = Math.sin(angle) * Math.min(1, t / 0.0008) * Math.exp(-((t / ring) ** 2));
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

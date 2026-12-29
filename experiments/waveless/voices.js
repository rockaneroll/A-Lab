// Every sound is made here from sines and noise. Each function returns two channels of samples.
const TAU = Math.PI * 2;
/** Semitones counted from A2, 110 Hz. */
export const pitch = (semitones) => 110 * 2 ** (semitones / 12);

const pair = (seconds, rate) => [0, 1].map(() => new Float32Array(Math.ceil(seconds * rate)));

export function noise(seed) {
  let s = seed;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) / 2147483648);
}

const fill = (out, rate, at) => {
  out.forEach((side, c) => { for (let i = 0; i < side.length; i++) side[i] = at(i / rate, c); });
  return out;
};

/** A falling sine with a click on the front, pushed until it can be heard on a phone. */
export function kick(rate) {
  let angle = 0;
  const mono = new Float32Array(Math.ceil(0.42 * rate)), next = noise(3);
  for (let i = 0; i < mono.length; i++) {
    const t = i / rate;
    angle += (TAU * (49 + 120 * Math.exp(-t / 0.026) + 260 * Math.exp(-t / 0.004))) / rate;
    const body = Math.sin(angle) * Math.min(1, t / 0.0008) * Math.exp(-((t / 0.2) ** 2) * 2.4);
    mono[i] = Math.tanh(3 * body + 0.5 * next() * Math.exp(-t / 0.0025)) * 0.9 * Math.min(1, (0.42 - t) / 0.03);
  }
  return [mono, mono];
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

export const clap = (rate) => filtered(pair(0.4, rate), rate, {
  hz: 1500, q: 0.9, seed: 21,
  shape: (t) => {
    const hands = t < 0.033 ? Math.exp(-(t % 0.011) / 0.004) : 0;
    return 0.9 * hands + (t >= 0.033 ? Math.exp(-(t - 0.033) / 0.075) : 0);
  },
});

/** Six square waves that share no common pitch, which is what a cymbal is, plus air. */
export function hat(rate, seconds) {
  const air = filtered(pair(seconds * 5, rate), rate, { hz: 4600, q: 0.9, high: true, seed: 40, shape: (t) => Math.exp(-t / seconds) });
  let low = 0, was = 0;
  const metal = air[0].map((_, i) => {
    let v = 0;
    for (const hz of [1210, 1732, 2093, 2741, 3318, 4177]) v += ((i * hz * 1.7) / rate) % 1 < 0.5 ? 1 : -1;
    low = 0.32 * (low + v - was); was = v; // keeps only the top
    return low * Math.exp(-i / rate / (seconds * 0.8));
  });
  air.forEach((side) => side.forEach((v, i) => { side[i] = v * 0.7 + metal[i] * 0.12; }));
  return air;
}

/** Two pebbles. */
export const click = (rate) => {
  const next = noise(9);
  return fill(pair(0.09, rate), rate, (t) => 0.7 * Math.sin(TAU * 1830 * t) * Math.exp(-t / 0.007) + 0.5 * Math.sin(TAU * 690 * t) * Math.exp(-t / 0.011) + 0.3 * next() * Math.exp(-t / 0.0015));
};

/** A small struck stone: a sine, a partial at 2.76 that dies fast, and a knock. */
export const pluck = (rate, semitones) => {
  const hz = pitch(semitones);
  return fill(pair(0.5, rate), rate, (t) => Math.min(1, t / 0.001) * (Math.sin(TAU * hz * t + 0.9 * Math.sin(TAU * hz * 2.76 * t) * Math.exp(-t / 0.018)) * Math.exp(-t / 0.11) + 0.18 * Math.sin(TAU * hz * 2.76 * t) * Math.exp(-t / 0.03)));
};

/** The big stone that marks a finished sentence. */
export const stone = (rate) => {
  const partials = [[1, 1, 1.5], [1.51, 0.5, 1.1], [2.27, 0.42, 0.7], [2.94, 0.3, 0.45], [3.83, 0.22, 0.25], [5.07, 0.15, 0.14], [6.61, 0.1, 0.07]];
  return fill(pair(3.5, rate), rate, (t, c) => {
    let v = 0;
    partials.forEach(([ratio, level, fall], i) => { v += level * (1 + (c ? 1 : -1) * ((i % 3) - 1) * 0.4) * Math.sin(TAU * pitch(19) * 2 * ratio * t) * Math.exp(-t / fall); });
    return v * Math.min(1, t / 0.0008) * Math.min(1, (3.5 - t) / 0.5);
  });
};

/** Round and short, with enough overtones to be heard on small speakers. */
export const bassNote = (rate, semitones) => {
  const hz = pitch(semitones);
  return fill(pair(0.3, rate), rate, (t) => {
    const a = TAU * hz * t;
    const over = [0.7, 0.45, 0.35, 0.2].reduce((sum, level, i) => sum + level * Math.sin((i + 2) * a) * Math.exp((-t * (i + 2)) / 0.3), 0);
    return Math.tanh(1.5 * (Math.sin(a) + over)) * Math.min(1, t / 0.004) * Math.exp(-t / 0.2) * Math.min(1, (0.3 - t) / 0.04);
  });
};

/** A saw wave with its corner rounded, so it does not whistle. */
export function saw(rate, phase = 0) {
  return (hz) => {
    const d = hz / rate;
    phase = (phase + d) % 1;
    const corner = phase < d ? 2 * (phase / d) - (phase / d) ** 2 - 1 : phase > 1 - d ? ((phase - 1) / d) ** 2 + (2 * (phase - 1)) / d + 1 : 0;
    return 2 * phase - 1 - corner;
  };
}

/** A minor ninth on saw waves, left bright: the mixer's filter darkens it. */
export const chord = (rate, root) => {
  const out = pair(0.42, rate);
  [-2, 3, 7, 14].forEach((n, i) => [-0.07, 0.07].forEach((off, side) => {
    const osc = saw(rate, (i * 0.37 + side * 0.21) % 1), hz = pitch(12 + root + n + off);
    for (let j = 0; j < out[0].length; j++) {
      const v = osc(hz);
      out[side][j] += v; out[1 - side][j] += v * 0.3;
    }
  }));
  out.forEach((side) => side.forEach((v, i) => {
    const t = i / rate;
    side[i] = v * 0.16 * Math.min(1, t / 0.002) * Math.exp(-t / 0.15) * Math.min(1, (0.42 - t) / 0.05);
  }));
  return out;
};

// Filters, echo and room. Each keeps its memory in plain arrays handed to it, so the band can be
// saved in the middle of a note and taken up again from there.

/** Turns a cut-off frequency into the number the filter wants. */
export const tuned = (hz, rate) => 2 * Math.sin((Math.PI * Math.min(rate / 7, hz)) / rate);

/** A resonant low-pass filter with memory `m`. The smaller `damp`, the longer it rings. */
export function lowpass(m, v, f, damp) {
  m[0] += f * m[1];
  m[1] += f * (v - m[0] - damp * m[1]);
  return m[0];
}

/** A second copy that drifts against the first, the other way round in the other ear, so that one voice has a width. */
export const wheel = (rate) => ({ reel: new Float32Array(Math.ceil(0.01 * rate)), at: 0, turn: 0.077 });
export function chorus(wheel, input, out, rate) {
  const { reel } = wheel, { length } = reel;
  for (let i = 0; i < input.length; i++) {
    const v = input[i], swing = 4 * Math.abs(((wheel.turn + 0.75) % 1) - 0.5) - 1;
    reel[wheel.at] = v;
    for (let c = 0; c < 2; c++) {
      const back = (0.00417 + (c ? -0.00394 : 0.00394) * swing) * rate, j = Math.floor(back);
      const a = reel[(wheel.at + length - j) % length], b = reel[(wheel.at + length - j - 1) % length];
      out[c][i] = v + 0.98 * (a + (b - a) * (back - j));
    }
    wheel.at = (wheel.at + 1) % length;
    wheel.turn = (wheel.turn + 0.298 / rate) % 1;
  }
}

const blank = (seconds, rate) => new Float32Array(Math.round(seconds * rate));

/** A loop of tape, long enough for four sixteenths of the slowest band. */
export const tape = (rate) => ({ reels: [blank(0.7, rate), blank(0.7, rate)], at: 0, dull: [0, 0], deep: [0, 0] });

/**
 * Adds to `out` what was played `gap` samples ago, and records it again a little duller and on the
 * other side. `was` and `mix` are the settings at the start and at the end of this sixteenth, `wait` the gap before it.
 */
export function echo(tape, input, out, was, mix, wait, gap) {
  const { reels, dull, deep } = tape, size = out[0].length, { length } = reels[0];
  for (let i = 0; i < size; i++) {
    const x = i / size, back = was.back + (mix.back - was.back) * x, level = was.echo + (mix.echo - was.echo) * x;
    const old = (tape.at + length - wait) % length, now = (tape.at + length - gap) % length;
    for (let c = 0; c < 2; c++) {
      const v = reels[c][old] + (reels[c][now] - reels[c][old]) * x;
      dull[c] += (v - dull[c]) * 0.42;
      deep[c] += (dull[c] - deep[c]) * 0.03; // the lows leave the loop, or they would pile up
    }
    const left = dull[0] - deep[0], right = dull[1] - deep[1];
    out[0][i] += left * level;
    out[1][i] += right * level;
    reels[0][tape.at] = Math.tanh(input[0][i] + right * back);
    reels[1][tape.at] = Math.tanh(input[1][i] * 0.6 + left * back);
    tape.at = (tape.at + 1) % length;
  }
}

const SPANS = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0613, 0.0671, 0.0797];
const SMEAR = [[0.0048, 0.0036], [0.0128, 0.0093]];

/** An empty room. */
export const room = (rate) => ({
  lines: SPANS.map((s) => blank(s, rate)), at: SPANS.map(() => 0), low: SPANS.map(() => 0),
  smears: SMEAR.map((sides) => sides.map((s) => blank(s, rate))), turn: SMEAR.map(() => [0, 0]),
});

/** Eight echoes that feed each other. A sound takes `mix.seconds` to die away in there. */
export function reverb({ lines, at, low, smears, turn }, input, out, was, mix) {
  const size = out[0].length, back = SPANS.map((s) => 10 ** ((-3 * s) / was.seconds));
  const more = SPANS.map((s, k) => (10 ** ((-3 * s) / mix.seconds) - back[k]) / size), heard = [0, 0];
  for (let i = 0; i < size; i++) {
    for (let c = 0; c < 2; c++) {
      let v = input[c][i];
      for (let k = 0; k < 2; k++) { // blurs what comes in, so that a drum does not rattle
        const line = smears[k][c], j = turn[k][c], old = line[j], put = v + 0.65 * old;
        line[j] = put;
        v = old - 0.65 * put;
        turn[k][c] = j + 1 === line.length ? 0 : j + 1;
      }
      heard[c] = v;
    }
    let sum = 0;
    for (let k = 0; k < 8; k++) sum += low[k] += (lines[k][at[k]] - low[k]) * 0.5;
    for (let k = 0; k < 8; k++) {
      lines[k][at[k]] = heard[k & 1] + (low[k] - sum / 4) * (back[k] + more[k] * i);
      if (++at[k] === lines[k].length) at[k] = 0;
    }
    const level = was.room + ((mix.room - was.room) * i) / size;
    out[0][i] += (low[0] + low[2] + low[4] + low[6]) * level;
    out[1][i] += (low[1] + low[3] + low[5] + low[7]) * level;
  }
}

/** Leaves everything up to `from` as it is, and rounds off what is louder so that it never passes `to`. */
export function soften(v, from, to) {
  const over = Math.abs(v) - from, room = to - from;
  return over <= 0 ? v : Math.sign(v) * (from + room * Math.tanh(over / room));
}

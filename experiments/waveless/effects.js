/** A stereo reverb: eight delay lines feeding each other, darker with every pass. */
export function room(rate, seconds) {
  const spans = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0613, 0.0671, 0.0797];
  const lines = spans.map((s) => new Float32Array(Math.round(s * rate)));
  const back = spans.map((s) => 10 ** ((-3 * s) / seconds));
  const at = new Int32Array(8), low = new Float32Array(8);
  return ([inL, inR], [outL, outR], level) => {
    for (let n = 0; n < inL.length; n++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) sum += low[k] += (lines[k][at[k]] - low[k]) * 0.5;
      for (let k = 0; k < 8; k++) {
        lines[k][at[k]] = (k & 1 ? inR[n] : inL[n]) + (low[k] - sum / 4) * back[k];
        if (++at[k] === lines[k].length) at[k] = 0;
      }
      outL[n] += (low[0] + low[2] + low[4] + low[6]) * level;
      outR[n] += (low[1] + low[3] + low[5] + low[7]) * level;
    }
  };
}

/** A dotted-eighth echo that bounces from side to side. */
export function echo(rate) {
  const lines = [0, 1].map(() => new Float32Array(Math.round(0.375 * rate)));
  let at = 0, lowL = 0, lowR = 0;
  return ([inL, inR], [outL, outR], back) => {
    for (let n = 0; n < inL.length; n++) {
      lowL += (lines[0][at] - lowL) * 0.35;
      lowR += (lines[1][at] - lowR) * 0.35;
      outL[n] += lowL; outR[n] += lowR;
      lines[0][at] = inL[n] * 0.8 + lowR * back;
      lines[1][at] = inR[n] * 0.5 + lowL * back;
      if (++at === lines[0].length) at = 0;
    }
  };
}

/** A resonant low-pass, twelve decibels an octave. The higher `damp`, the duller the peak. */
export function lowpass(rate, damp) {
  let low = 0, band = 0, f = 0;
  return {
    tune(hz) { f = 2 * Math.sin((Math.PI * Math.min(rate / 7, hz)) / rate); },
    run(v) { low += f * band; band += f * (v - low - damp * band); return low; },
  };
}

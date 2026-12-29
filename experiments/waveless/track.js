import { echo, lowpass, room } from "./effects.js";
import { BAR, PHRASE, RAIN, ROUND, STRIKE, bass, chords, line, open, plays, roots, step, tune } from "./score.js";
import { bassNote, chord, clap, click, hat, kick, noise, pitch, pluck, saw, stone } from "./voices.js";

/** Three ways to mix the same band. */
export const mixes = {
  deep: { chord: 1.35, line: 0, bass: 0.25, echo: 0.42, room: 0.2 },
  acid: { chord: 0.6, line: 0.3, bass: 0.17, echo: 0.3, room: 0.14 },
  dub: { chord: 1.45, line: 0, bass: 0.26, echo: 0.72, room: 0.3 },
};

const HATS = [0.7, 0.42, 1, 0.55];
/** Every root of the bass sits in the same octave, below the chords. */
const deep = (n, root) => n + (root < 0 ? root : root - 12);

/**
 * The band, played one sixteenth at a time. `rounds(n)` gives the score of round n;
 * every call to the function returned gives the next eighth of a second, without a seam.
 */
export function track(rate, rounds) {
  const size = rate / 8;
  const pairs = (names) => Object.fromEntries(names.map((name) => [name, [new Float32Array(size), new Float32Array(size)]]));
  const buses = pairs(["drums", "low", "keys", "room", "echo", "back"]);
  const drums = { kick: kick(rate), clap: clap(rate), shut: hat(rate, 0.024), open: hat(rate, 0.085), click: click(rate), stone: stone(rate) };
  const plucks = new Map([..."ABCDEFGHIJ"].map((char) => [tune(char), pluck(rate, tune(char))]));
  const stabs = new Map(roots.map((root) => [root, chord(rate, root)]));
  const lows = new Map(roots.flatMap((root) => bass.filter((n) => n !== null).map((n) => deep(n, root))).map((n) => [n, bassNote(rate, n)]));

  const reverb = room(rate, 1.9), repeat = echo(rate), hiss = noise(77), osc = saw(rate);
  const sweep = [lowpass(rate, 0.55), lowpass(rate, 0.55)], wind = lowpass(rate, 0.9), squelch = [lowpass(rate, 0.2), lowpass(rate, 0.9)];
  let voices = [], n = 0, kicked = rate, mix = mixes.deep, note = null, hz = 55, amp = 0, edge = 0;

  const start = (data, late, gain, { pan = 0, bus = "drums", room = 0, echo = 0 } = {}) =>
    voices.push({ data, at: -Math.round(late * rate), bus, room, echo, gains: [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)] });

  function cue(t, k, into, { phrases, next }) {
    const first = Math.round(t * 8), s = first % 16, bar = Math.floor(t / BAR), root = roots[bar % 4];
    const late = step(first) - t, on = (name) => plays(name, t), phrase = phrases[k];
    if (s % 4 === 0 && on("kick")) { start(drums.kick, 0, 0.44); kicked = 0; }
    if (s % 8 === 4 && on("clap")) start(drums.clap, 0, 0.95, { room: 0.18 });
    if (on("hat")) start(drums.shut, late, 0.24 * HATS[s % 4] * (0.85 + 0.06 * ((s * 7) % 5)), { pan: 0.25 });
    if (s % 4 === 2 && on("ride")) start(drums.open, late, 0.2, { pan: -0.2, room: 0.05 });
    if (bass[s] !== null && on("bass")) start(lows.get(deep(bass[s], root)), late, mix.bass, { bus: "low" });
    if (chords[bar % 2].includes(s) && on("chord")) start(stabs.get(root), late, mix.chord, { bus: "keys" });
    if (!phrase) {
      const falls = next.find((l) => l.lands >= into && l.lands < into + 0.125);
      if (falls) sing(falls.char, late, 0.07, (falls.rest.column % 7) / 6 - 0.5);
      return;
    }
    // What the letters do, you hear: a small stone for each word that lands, a pebble for each letter that is given back.
    const now = ({ at }) => at >= into && at < into + 0.125;
    for (const { char, size: letters, pan } of phrase.drops.filter(now)) sing(char, late, 0.18 + 0.012 * letters, pan);
    for (const { pan } of phrase.clicks.filter(now)) start(drums.click, late, 0.16, { pan, room: 0.12 });
    if (into >= STRIKE - 0.5 && into < STRIKE) start(drums.clap, late, 0.15 + 0.3 * (into - STRIKE + 0.5), { room: 0.3 });
    if (into === STRIKE) start(drums.stone, 0, 0.09, { room: 0.5, echo: 0.25 });
  }

  const sing = (char, late, gain, pan) =>
    start(plucks.get(tune(char)), late, gain, { pan, bus: "low", room: 0.25, echo: 0.5 });

  /** Adds every sounding voice to its buses and forgets the ones that have ended. */
  function play() {
    voices = voices.filter((voice) => {
      const { data, at, gains, bus } = voice, end = Math.min(size, data[0].length - at);
      for (const c of [0, 1]) {
        const source = data[c], gain = gains[c], out = buses[bus][c], toRoom = buses.room[c], toEcho = buses.echo[c];
        for (let i = Math.max(0, -at); i < end; i++) {
          const v = source[i + at] * gain;
          out[i] += v; toRoom[i] += v * voice.room; toEcho[i] += v * voice.echo;
        }
      }
      voice.at += size;
      return voice.at < data[0].length;
    });
  }

  return (flavour) => {
    for (const name in buses) for (const side of buses[name]) side.fill(0);
    const now = n / 8, number = Math.floor(now / ROUND), t = now - number * ROUND;
    const k = Math.floor(Math.min(t, RAIN) / PHRASE), into = t - k * PHRASE, was = mix;
    mix = Object.fromEntries(Object.entries(mixes[flavour]).map(([name, v]) => [name, was[name] + (v - was[name]) * 0.2]));
    cue(t, k, into, rounds(number));
    play();

    const wide = t < RAIN ? open(into) : 0.2 + into / 40;
    // Air rises as a passage gathers and lets go once it lands.
    const lift = t >= RAIN ? 0 : into < STRIKE ? 0.03 * (into / STRIKE) ** 2 : 0.03 * Math.max(0, 1 - (into - STRIKE) / 4);
    for (const side of sweep) side.tune(480 * 11 ** wide);
    wind.tune(700 * 9 ** wide);
    const [drumsL, drumsR] = buses.drums, [lowL, lowR] = buses.low, [keysL, keysR] = buses.keys;
    const turn = Math.round((step(n) - now) * rate), next = plays("line", t) ? line[n % 32] : null;
    for (let i = 0; i < size; i++) {
      if (i === turn) {
        if (next && !note?.[2]) { amp = 1; edge = next[1] ? 1 : 0.5; }
        note = next;
      }
      if (i % 16 === 0) {
        if (note) hz += (pitch(note[0] - 12) - hz) * (1 - Math.exp(-16 / rate / 0.012));
        for (const f of squelch) f.tune(170 * 9 ** wide * (1 + 5 * edge * edge));
      }
      amp *= note ? 1 - 1 / (0.2 * rate) : 1 - 1 / (0.02 * rate);
      edge *= 1 - 1 / (0.09 * rate);
      let acid = 0;
      if (mix.line > 0.001 || was.line > 0.001) {
        acid = Math.tanh(1.6 * squelch[1].run(squelch[0].run(osc(hz) * amp))) * (was.line + ((mix.line - was.line) * i) / size);
      }
      const left = sweep[0].run(keysL[i]), right = sweep[1].run(keysR[i]), air = wind.run(hiss()) * lift;
      buses.echo[0][i] += left * 0.5 + acid * 0.2; buses.echo[1][i] += right * 0.5 + acid * 0.12;
      buses.room[0][i] += left * 0.3 + air; buses.room[1][i] += right * 0.3 - air;
      // Everything but the drums makes way for the kick.
      const duck = 1 - 0.7 * Math.exp(-(((kicked + i) / (0.13 * rate)) ** 2));
      drumsL[i] += (lowL[i] + left + acid) * duck + air;
      drumsR[i] += (lowR[i] + right + acid) * duck - air * 0.6;
    }
    repeat(buses.echo, buses.back, mix.echo);
    reverb(buses.room, buses.back, mix.room);
    const out = buses.drums.map((side, c) => side.map((v, i) => {
      const duck = 1 - 0.5 * Math.exp(-(((kicked + i) / (0.13 * rate)) ** 2));
      return Math.tanh(1.2 * (v + buses.back[c][i] * duck)) * 0.85;
    }));
    kicked += size;
    n++;
    return out;
  };
}

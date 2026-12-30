import { echo, lowpass, reverb, room, tape, tuned } from "./effects.js";
import { chordAt, harmony, mixes, strike } from "./mixes.js";
import { PHRASE, RAIN, ROUND, SIXTEENTH, STRIKE, count, open, plays, step, tune } from "./score.js";
import { click, hat, hiss, keys, kick, pitch, pluck, read, saw, snare, stone, wave } from "./voices.js";

const PAD = wave(Array.from({ length: 24 }, (_, k) => (k + 1) ** -1.15));
const SOLO = wave([1, 0.3, 0.12, 0.05]);
const LAP = count(ROUND), GATHER = count(STRIKE), PASSAGE = count(PHRASE);

/**
 * The band, played one sixteenth at a time. `rounds(n)` gives the score of round n. Every call to the
 * function returned gives the next sixteenth as the named mix plays it, and the seams do not show, even
 * where the mix changes. `save` and `load` take the whole band back to an earlier moment.
 */
export function track(rate, rounds) {
  const size = Math.round(SIXTEENTH * rate);
  const buses = Object.fromEntries(["drums", "band", "keys", "room", "echo", "back"].map((name) => [name, [new Float32Array(size), new Float32Array(size)]]));
  const sounds = { click: click(rate), stone: stone(rate), crash: hat(rate, { hz: 6400, ring: 0.5, metal: 0.1 }) };
  for (const char of "ABCDEFGHIJ") sounds[`pluck ${tune(char)}`] = pluck(rate, tune(char));
  const overs = {};
  for (const [name, { kit, over }] of Object.entries(mixes)) {
    overs[name] = wave(over);
    Object.assign(sounds, { [`${name} kick`]: kick(rate, kit.kick), [`${name} snare`]: snare(rate, kit.snare), [`${name} hat`]: hat(rate, kit.hat), [`${name} ride`]: hat(rate, kit.ride) });
    for (const { voices } of harmony) sounds[`${name} ${voices}`] ??= keys(rate, voices, kit.keys);
  }

  // Everything that lasts longer than a sixteenth is in here, as plain data.
  const still = () => ({ phase: 0, hz: 55, goal: 55, glide: 1, held: false, slid: false, env: 0, amp: 0, edge: 0, wave: 0 });
  let s = {
    n: 0, mix: null, voices: [], kicked: rate, duck: 0, hiss: 77, bass: still(), line: still(),
    pad: { bank: 0, chords: [harmony[0].voices, harmony[0].voices], phases: Array.from({ length: 16 }, (_, i) => (i * 0.37) % 1), amps: [0, 0] },
    sweep: [[0, 0], [0, 0]], wind: [0, 0], squelch: [[0, 0], [0, 0]], thin: 0, room: room(rate), tape: tape(size),
  };

  /** How much of the way to a goal one sample goes, to be nearly there after `seconds`. */
  const near = (seconds) => 1 - Math.exp(-1 / (seconds * rate));
  const start = (name, late, gain, { pan = 0, bus = "drums", room = 0, echo = 0 } = {}) =>
    s.voices.push({ name, at: -late, bus, room, echo, gains: [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)] });
  const sing = (char, late, gain, pan) => start(`pluck ${tune(char)}`, late, gain, { pan, bus: "band", room: 0.3, echo: 0.5 });

  /** Starts whatever is struck in sixteenth `m` of the round, `late` samples into it. Says whether the kick was. */
  function cue(m, late, mix, desk, { phrases, next }) {
    const t = m * SIXTEENTH, hit = (player) => (plays(player, t, mix) ? strike(mix, player, m) : 0);
    const thump = hit("kick"), crack = hit("snare"), tick = hit("hat"), ring = hit("ride"), struck = hit("chord");
    if (thump) start(`${mix} kick`, late, desk.kick * thump);
    if (crack) start(`${mix} snare`, late, desk.snare * crack, { room: 0.5, echo: crack > 0.5 ? desk.throw : 0 });
    if (tick) start(`${mix} hat`, late, desk.hat * tick * (0.85 + 0.05 * ((m * 7) % 5)), { pan: 0.2, room: 0.1 });
    if (ring) start(`${mix} ride`, late, desk.ride * ring, { pan: -0.25, room: 0.1 });
    if (struck && desk.keys) start(`${mix} ${chordAt(m).voices}`, late, desk.keys * struck, { bus: "keys" });

    const k = Math.floor(m / PASSAGE), q = m - k * PASSAGE, now = ({ at }) => count(at) === q, phrase = phrases[k];
    if (!phrase) {
      const falls = next.find((l) => count(l.lands) === q);
      if (falls) sing(falls.char, late, 0.07, (falls.rest.column % 7) / 6 - 0.5);
      return thump;
    }
    // What the letters do, you hear: a small stone for each word that lands, a pebble for each letter that is given back.
    for (const { char, size: letters, pan } of phrase.drops.filter(now)) sing(char, late, 0.12 + 0.01 * letters, pan);
    for (const { pan } of phrase.clicks.filter(now)) start("click", late, 0.14, { pan, room: 0.15 });
    if (q >= GATHER - 4 && q < GATHER) start(`${mix} snare`, late, desk.snare * (0.3 + 0.15 * (q - GATHER + 4)), { room: 0.6 });
    if (q === GATHER) { start("stone", 0, 0.08, { room: 0.5, echo: 0.25 }); start("crash", 0, 0.12, { room: 0.2 }); }
    return thump;
  }

  /** Adds every sounding voice to its buses and forgets the ones that have ended. */
  function strikes() {
    s.voices = s.voices.filter((voice) => {
      const data = sounds[voice.name], { at, gains, bus } = voice, end = Math.min(size, data[0].length - at);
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

  /** A held note takes over from the one before: struck afresh, or slid into. */
  function take(voice, note) {
    if (note?.hit && !voice.slid) Object.assign(voice, { env: note.hit, edge: note.hit, glide: near(0.004) });
    else if (voice.slid) voice.glide = near(0.022);
    if (note) voice.goal = pitch(note.note);
    Object.assign(voice, { held: !!note, slid: !!note?.slide });
  }
  /** Moves a held note on by one sample. */
  function hold(voice, rise, fall) {
    voice.hz += (voice.goal - voice.hz) * voice.glide;
    voice.phase = (voice.phase + voice.hz / rate) % 1;
    voice.env *= fall;
    voice.amp += ((voice.held ? voice.env : 0) - voice.amp) * rise;
  }

  function bass(note, late, was, desk, from, to) {
    const { bass } = s, out = buses.band, rise = near(0.004), fall = 1 - near(desk.fall);
    for (let i = 0; i < size; i++) {
      if (i === late) take(bass, note);
      hold(bass, rise, fall);
      const x = i / size, a = read(from, bass.phase), v = a + (read(to, bass.phase) - a) * x;
      const deep = v * bass.amp * (was.bass + (desk.bass - was.bass) * x);
      out[0][i] += deep; out[1][i] += deep;
    }
  }

  /** The line on top: a saw through a filter that sings, or a soft voice with a tremble. */
  function line(m, note, late, was, desk, wide) {
    const { line, squelch } = s, acid = was.acid || desk.acid, solo = was.solo || desk.solo;
    const rise = near(acid ? 0.002 : 0.03), fall = 1 - near(acid ? 0.16 : 1.2), calm = 1 - near(0.07), thin = near(0.0016);
    let f = 0;
    for (let i = 0; i < size; i++) {
      if (i === late) take(line, note);
      hold(line, rise, fall);
      const x = i / size;
      if (acid) {
        // Down and up again every six sixteenths, and further on a hard strike.
        if (i % 16 === 0) f = tuned(desk.low * (desk.high / desk.low) ** (0.5 + 0.5 * Math.cos((Math.PI * (m + x)) / 3)) * (0.5 + 0.6 * wide) * (1 + 0.8 * line.edge * line.edge), rate);
        line.edge *= calm;
        const v = lowpass(squelch[1], lowpass(squelch[0], saw(line.phase, line.hz / rate) * line.amp, f, 0.16), f, 0.9);
        s.thin += (v - s.thin) * thin; // what the bass has already
        const loud = Math.tanh(1.8 * (v - s.thin)) * (was.acid + (desk.acid - was.acid) * x);
        buses.band[0][i] += loud; buses.band[1][i] += loud;
        buses.echo[0][i] += loud * 0.5; buses.echo[1][i] += loud * 0.3;
        buses.room[0][i] += loud * 0.4; buses.room[1][i] += loud * 0.4;
      } else if (solo) {
        line.wave = (line.wave + 5.2 / rate) % 1;
        const v = read(SOLO, (line.phase + 0.012 * Math.sin(2 * Math.PI * line.wave) + 1) % 1) * line.amp * (was.solo + (desk.solo - was.solo) * x);
        buses.band[0][i] += v * 0.7; buses.band[1][i] += v;
        buses.echo[0][i] += v * 0.7; buses.echo[1][i] += v * 0.5;
        buses.room[0][i] += v * 0.5; buses.room[1][i] += v * 0.5;
      }
    }
  }

  /** Four notes held for as long as the harmony stays, each a little apart on the two sides. A new chord swells in as the old one sinks. */
  function pads(m, on, was, desk) {
    const { pad } = s, { voices } = chordAt(m);
    if (!was.pad && !desk.pad) return;
    if (`${pad.chords[pad.bank]}` !== `${voices}`) { pad.bank = 1 - pad.bank; pad.chords[pad.bank] = voices; }
    for (const bank of [0, 1]) {
      const goal = on && bank === pad.bank ? 1 : 0, go = near(goal ? 0.14 : 0.3), from = pad.amps[bank];
      if (!goal && from < 0.0005) continue;
      for (let v = 0; v < 8; v++) {
        const side = v % 2, out = buses.keys[side], other = buses.keys[1 - side], at = bank * 8 + v;
        const d = pitch(pad.chords[bank][v >> 1] + (side ? 0.06 : -0.06) + 0.05 * Math.sin(m * 0.09 + v * 1.7)) / rate;
        let phase = pad.phases[at], amp = from;
        for (let i = 0; i < size; i++) {
          phase += d; if (phase >= 1) phase--;
          amp += (goal - amp) * go;
          const loud = read(PAD, phase) * amp * (was.pad + ((desk.pad - was.pad) * i) / size);
          out[i] += loud; other[i] += loud * 0.22;
        }
        pad.phases[at] = phase;
        if (v === 7) pad.amps[bank] = amp;
      }
    }
  }

  const play = (mix) => {
    for (const name in buses) for (const side of buses[name]) side.fill(0);
    const number = Math.floor(s.n / LAP), m = s.n - number * LAP, t = m * SIXTEENTH, k = Math.min(Math.floor(RAIN / PHRASE), Math.floor(m / PASSAGE)), into = t - k * PHRASE;
    const { desk } = mixes[mix], was = mixes[s.mix ?? mix].desk, late = Math.round((step(m) - t) * rate);
    const wide = t < RAIN ? open(into) : 0.2 + into / 40, noteOf = (player) => (plays(player, t, mix) ? mixes[mix][player][m % mixes[mix][player].length] : null);
    const thump = cue(m, late, mix, desk, rounds(number));
    strikes();
    bass(noteOf("bass"), late, was, desk, overs[s.mix ?? mix], overs[mix]);
    line(m, noteOf("line"), late, was, desk, wide);
    pads(m, plays("chord", t, mix), was, desk);

    // Air rises as a passage gathers and lets go once it lands.
    const lift = t >= RAIN ? 0 : into < STRIKE ? 0.03 * (into / STRIKE) ** 2 : 0.03 * Math.max(0, 1 - (into - STRIKE) / 3);
    const dark = tuned(desk.low * (desk.high / desk.low) ** wide, rate), gust = tuned(700 * 9 ** wide, rate), soft = near(0.0015);
    const { drums, band, keys: chords } = buses;
    for (let i = 0; i < size; i++) {
      if (thump && i === late) s.kicked = 0;
      s.duck += (Math.exp(-((s.kicked++ / (0.11 * rate)) ** 2)) - s.duck) * soft; // everything but the drums makes way for the kick
      s.hiss = hiss(s.hiss);
      const x = i / size, duck = 1 - (was.pump + (desk.pump - was.pump) * x) * s.duck, push = was.push + (desk.push - was.push) * x;
      const left = lowpass(s.sweep[0], chords[0][i], dark, 0.8), right = lowpass(s.sweep[1], chords[1][i], dark, 0.8);
      const air = lowpass(s.wind, s.hiss / 2147483648, gust, 0.9) * lift;
      buses.echo[0][i] += left * 0.4; buses.echo[1][i] += right * 0.4;
      buses.room[0][i] += left * 0.35 + air; buses.room[1][i] += right * 0.35 - air;
      drums[0][i] = Math.tanh(push * drums[0][i]) / push ** 0.6 + (band[0][i] + left) * duck + air;
      drums[1][i] = Math.tanh(push * drums[1][i]) / push ** 0.6 + (band[1][i] + right) * duck - air * 0.6;
      band[0][i] = duck;
    }
    echo(s.tape, s.n, buses.echo, buses.back, was, desk);
    reverb(s.room, buses.room, buses.back, was, desk);
    Object.assign(s, { mix, n: s.n + 1 });
    return drums.map((side, c) => side.map((v, i) => Math.tanh(1.2 * (v + buses.back[c][i] * (0.4 + 0.6 * band[0][i]))) * 0.85));
  };
  play.save = () => structuredClone(s);
  play.load = (saved) => { s = structuredClone(saved); };
  return play;
}

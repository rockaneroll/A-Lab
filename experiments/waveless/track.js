import { echo, lowpass, reverb, room, soften, tape, tuned } from "./effects.js";
import { mixes } from "./mixes.js";
import { PHRASE, RAIN, ROUND, SIXTEENTH, STRIKE, count, open, plays } from "./score.js";
import { chordAt, strike, take } from "./takes.js";
import { bell, hat, keys, kick, pitch, read, saw, snare, wave } from "./voices.js";

const PAD = wave(Array.from({ length: 24 }, (_, k) => (k + 1) ** -1.15));
const SOLO = wave([1, 0.3, 0.12, 0.05]);
const MAKERS = { kick, snare, hat, ride: hat, keys, bell };
const LAP = count(ROUND), GATHER = count(STRIKE), PASSAGE = count(PHRASE);

/**
 * The band, played one sixteenth at a time, and nothing but the band: a note of its own is a hand's to
 * play. Every call to the function returned gives the next sixteenth as the named mix plays it, as long as it is
 * there, and the seams do not show, even where the mix changes. `save` and `load` take it all back to an earlier moment.
 */
export function track(rate) {
  let size = 0, buses; // as long as a sixteenth of the band that plays
  const long = ({ sixteenth }) => Math.round(sixteenth * rate);
  // The bass of each band, and the same without its ground note for the one that beats against it.
  const overs = Object.fromEntries(Object.entries(mixes).map(([name, { over }]) => [name, [wave(over), wave([0, ...over.slice(1)])]]));

  /** What is struck is made when it is first needed, from its name: "kick deep", or with notes "keys deep 3,10,19,26". The last forty are kept. */
  const made = new Map();
  function sound(name) {
    const [kind, band, notes] = name.split(" "), recipe = mixes[band]?.kit[kind];
    const data = made.get(name) ?? (notes ? MAKERS[kind](rate, notes.split(",").map(Number), recipe) : recipe ? MAKERS[kind](rate, recipe) : hat(rate, { hz: 6400, ring: 0.5, metal: 0.1 }));
    made.delete(name);
    made.set(name, data);
    if (made.size > 40) made.delete(made.keys().next().value);
    return data;
  }

  // Everything that lasts longer than a sixteenth is in here, as plain data.
  const still = () => ({ phase: 0, twin: 0, hz: 55, goal: 55, glide: 1, held: false, slid: false, env: 0, amp: 0, edge: 0, wave: 0 });
  let s = {
    n: 0, mix: null, voices: [], kicked: rate, duck: 0, bass: still(), line: still(),
    pad: { bank: 1, chords: [[], []], phases: Array.from({ length: 16 }, (_, i) => (i * 0.37) % 1), amps: [0, 0] },
    sweep: [[0, 0], [0, 0]], squelch: [[0, 0], [0, 0]], thin: 0, room: room(rate), tape: tape(rate),
  };

  /** How much of the way to a goal one sample goes, to be nearly there after `seconds`. */
  const near = (seconds) => 1 - Math.exp(-1 / (seconds * rate));
  const start = (name, late, gain, { pan = 0, bus = "drums", room = 0, echo = 0 } = {}) =>
    s.voices.push({ name, at: -late, bus, room, echo, gains: [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)] });

  /** Starts whatever is struck in sixteenth `m` of the round, `late` samples into it. Says whether the kick was. */
  function cue(m, late, mix, { name, key, desk, line }) {
    const t = m * SIXTEENTH, tuned = (notes) => notes.map((note) => note + key), hit = (player) => (plays(player, t, mix) ? strike(mix, player, m) : 0);
    const thump = hit("kick"), crack = hit("snare"), tick = hit("hat"), ring = hit("ride"), struck = hit("chord"), rung = desk.bell && hit("line");
    if (thump) start(`kick ${name}`, late, desk.kick * thump);
    if (crack) start(`snare ${name}`, late, desk.snare * crack, { room: 0.5, echo: crack > 0.5 ? desk.throw : 0 });
    if (tick) start(`hat ${name}`, late, desk.hat * tick * (0.85 + 0.05 * ((m * 7) % 5)), { pan: 0.2, room: 0.1 });
    if (ring) start(`ride ${name}`, late, desk.ride * ring, { pan: -0.25, room: 0.1 });
    if (struck && desk.keys) start(`keys ${name} ${tuned(chordAt(m, mix).voices)}`, late, desk.keys * struck, { bus: "keys" });
    if (rung) start(`bell ${name} ${tuned([line[m % line.length].note])}`, late, desk.bell * rung, { bus: "keys" });

    // A fill leads to the moment a passage stands, and a cymbal marks it.
    const q = t < RAIN ? m % PASSAGE : -1;
    if (q >= GATHER - 4 && q < GATHER && desk.fill) start(`snare ${name}`, late, desk.fill * desk.snare * (0.3 + 0.15 * (q - GATHER + 4)), { room: 0.6 });
    if (q === GATHER && desk.crash) start("crash", 0, desk.crash, { room: 0.2 });
    return thump;
  }

  /** Adds every sounding voice to its buses and forgets the ones that have ended. */
  function strikes() {
    s.voices = s.voices.filter((voice) => {
      const data = sound(voice.name), { at, gains, bus } = voice, end = Math.min(size, data[0].length - at);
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
  function grip(voice, note, key) {
    if (note?.hit && !voice.slid) Object.assign(voice, { env: note.hit, edge: note.hit, glide: near(0.004) });
    else if (voice.slid) voice.glide = near(0.022);
    if (note) voice.goal = pitch(note.note + key);
    Object.assign(voice, { held: !!note, slid: !!note?.slide });
  }
  /** Moves a held note on by one sample. */
  function hold(voice, rise, fall) {
    voice.hz += (voice.goal - voice.hz) * voice.glide;
    voice.phase = (voice.phase + voice.hz / rate) % 1;
    voice.env *= fall;
    voice.amp += ((voice.held ? voice.env : 0) - voice.amp) * rise;
  }

  function bass(note, late, was, desk, key, from, to) {
    const { bass } = s, out = buses.band, rise = near(desk.swell), fall = 1 - near(desk.fall);
    for (let i = 0; i < size; i++) {
      if (i === late) grip(bass, note, key);
      hold(bass, rise, fall);
      const x = i / size, a = read(from[0], bass.phase), v = a + (read(to[0], bass.phase) - a) * x, twin = was.twin + (desk.twin - was.twin) * x;
      bass.twin = (bass.twin + (bass.hz * 1.009) / rate) % 1;
      const deep = (v + (twin && twin * read(to[1], bass.twin))) * bass.amp * (was.bass + (desk.bass - was.bass) * x);
      out[0][i] += deep; out[1][i] += deep;
    }
  }

  /** The line on top: a saw through a filter that sings, or a soft voice with a tremble. */
  function line(m, note, late, was, desk, key, wide) {
    const { line, squelch } = s, acid = was.acid || desk.acid, solo = was.solo || desk.solo;
    const rise = near(acid ? 0.002 : 0.03), fall = 1 - near(acid ? 0.16 : 1.2), calm = 1 - near(0.07), thin = near(0.0016);
    let f = 0;
    for (let i = 0; i < size; i++) {
      if (i === late) grip(line, note, key);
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
  function pads(m, on, was, desk, { voices }, key) {
    const { pad } = s;
    if (!was.pad && !desk.pad) return;
    const chord = voices.map((note) => note + key);
    if (`${pad.chords[pad.bank]}` !== `${chord}`) { pad.bank = 1 - pad.bank; pad.chords[pad.bank] = chord; }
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
    const band = take(mix), before = take(s.mix ?? mix);
    if (size !== long(band)) {
      size = long(band);
      buses = Object.fromEntries(["drums", "band", "keys", "room", "echo", "back"].map((name) => [name, [new Float32Array(size), new Float32Array(size)]]));
    }
    for (const name in buses) for (const side of buses[name]) side.fill(0);
    const m = s.n % LAP, t = m * SIXTEENTH, k = Math.min(Math.floor(RAIN / PHRASE), Math.floor(m / PASSAGE)), into = t - k * PHRASE;
    const { desk, key } = band, was = before.desk, late = m % 2 ? Math.round(band.late * size) : 0;
    const wide = t < RAIN ? open(into) : 0.2 + into / 40, noteOf = (player) => (plays(player, t, mix) ? band[player][m % band[player].length] : null);
    const thump = cue(m, late, mix, band);
    strikes();
    bass(noteOf("bass"), late, was, desk, key, overs[before.name], overs[band.name]);
    line(m, noteOf("line"), late, was, desk, key, wide);
    pads(m, plays("chord", t, mix), was, desk, chordAt(m, mix), key);

    const dark = tuned(desk.low * (desk.high / desk.low) ** wide, rate), soft = near(0.0015);
    const { drums, band: low, keys: chords } = buses;
    for (let i = 0; i < size; i++) {
      if (thump && i === late) s.kicked = 0;
      s.duck += (Math.exp(-((s.kicked++ / (0.11 * rate)) ** 2)) - s.duck) * soft; // everything but the drums makes way for the kick
      const x = i / size, duck = 1 - (was.pump + (desk.pump - was.pump) * x) * s.duck, push = was.push + (desk.push - was.push) * x;
      const left = lowpass(s.sweep[0], chords[0][i], dark, 0.8), right = lowpass(s.sweep[1], chords[1][i], dark, 0.8);
      buses.echo[0][i] += left * 0.4; buses.echo[1][i] += right * 0.4;
      buses.room[0][i] += left * 0.35; buses.room[1][i] += right * 0.35;
      drums[0][i] = Math.tanh(push * drums[0][i]) / push ** 0.6 + (low[0][i] + left) * duck;
      drums[1][i] = Math.tanh(push * drums[1][i]) / push ** 0.6 + (low[1][i] + right) * duck;
      low[0][i] = duck;
    }
    echo(s.tape, buses.echo, buses.back, was, desk, was.gap * long(before), desk.gap * size);
    reverb(s.room, buses.room, buses.back, was, desk);
    Object.assign(s, { mix, n: s.n + 1 });
    return drums.map((side, c) => side.map((v, i) => soften(0.95 * (v + buses.back[c][i] * (0.4 + 0.6 * low[0][i])), 0.7, 0.9)));
  };
  play.save = () => structuredClone(s);
  play.load = (saved) => { s = structuredClone(saved); };
  return play;
}

import test from "node:test";
import assert from "node:assert/strict";
import { mixes } from "../experiments/waveless/mixes.js";
import { soften } from "../experiments/waveless/effects.js";
import { depth } from "../experiments/waveless/relief.js";
import { LOOSE, PHRASE, RAIN, ROUND, SIXTEENTH, STRIKE, heard, lights, place, plays, round, step, wet } from "../experiments/waveless/score.js";
import { chordAt, take } from "../experiments/waveless/takes.js";
import { passages, supply } from "../experiments/waveless/text.js";
import { track } from "../experiments/waveless/track.js";
import { pluck } from "../experiments/waveless/voices.js";

const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);
const view = { column: (c) => c * 10, row: (r) => r * 12, layer: (l) => 900 - l * 4, sky: -10, floor: 1000 };
const spot = ({ column, layer }) => `${column} ${layer}`;

test("letters are only ever lent, and the last passage spends them all", () => {
  const { phrases, first, next } = round(20, 0);
  phrases.forEach(({ letters, source }, k) => {
    const kept = letters.filter((l) => l.rest);
    assert.equal(letters.length, total(supply(k)), source);
    assert.equal(kept.length, total(supply(k + 1)), source);
    assert.equal(new Set(kept.map((l) => spot(l.rest))).size, kept.length, `${source}: two letters in one place`);
    if (phrases[k + 1]) assert.deepEqual(phrases[k + 1].letters.map((l) => l.heap), kept.map((l) => l.rest));
  });
  assert.equal(first.length, next.length);
  assert.deepEqual(round(20, 1).first, next);
});

test("the grid spells every passage on phones and desktops", () => {
  for (const columns of [14, 20, 30]) for (const { letters, text } of round(columns, 0).phrases) {
    const read = letters.filter((l) => l.cell).sort((a, b) => a.cell.row - b.cell.row || a.cell.column - b.cell.column);
    assert.equal(read.map((l) => l.char).join(""), text.toUpperCase().replace(/[^A-Z]/g, ""));
    assert.ok(read.every((l) => l.cell.column < columns));
  }
});

test("letters move along the grid, never across it at an angle", () => {
  const { phrases, next } = round(20, 0);
  for (const letter of [...phrases[3].letters, ...next]) {
    let was = place(letter, 0, view);
    for (let t = 0.02; t < PHRASE; t += 0.02) {
      const now = place(letter, t, view);
      assert.ok(Math.abs(now.x - was.x) < 0.35 || Math.abs(now.y - was.y) < 0.35, `${letter.char} at ${t.toFixed(2)}`);
      was = now;
    }
  }
});

test("every landing and every fall is on a sixteenth, and done before the next passage", () => {
  const onGrid = (t) => [0, 1].some((odd) => Math.abs(t - step(2 * Math.round((t / SIXTEENTH - odd) / 2) + odd)) < 1e-6);
  for (const { letters } of round(20, 0).phrases) {
    for (const letter of letters.filter((l) => l.cell)) {
      const landed = letter.leaves + 14 * SIXTEENTH;
      for (const at of [letter.lands, landed]) assert.ok(onGrid(at) && at < PHRASE - 0.5, `${at}`);
      assert.ok(Math.abs(place(letter, landed, view).y - (letter.rest ? view.layer(letter.rest.layer) : view.floor)) < 1e-6, `${letter.char} has landed`);
      assert.ok(letter.lands < STRIKE);
      assert.ok(wet(letter, STRIKE - 0.01) <= 0.4 && wet(letter, STRIKE + 0.1) > 0.98 && wet(letter, LOOSE) < 0.15);
    }
  }
});

test("letters answer only players that are in", () => {
  for (const mix in mixes) for (let t = 0; t < ROUND; t += 0.37) {
    const lit = lights(t, mix);
    assert.ok(Object.values(lit).every((v) => v >= 0 && v <= 1));
    if (t % PHRASE > 3 && !plays("chord", t, mix) && !plays("chord", t - 2, mix)) assert.ok(lit.E < 0.01, `E at ${t} in ${mix}`);
  }
});

const rate = 16000, long = (mix) => Math.round(take(mix).sixteenth * rate);
/** Renders `seconds` of music and returns the loudness of every beat, checking each sample on the way. */
function listen(flavour, seconds) {
  const play = track(rate), beats = [], size = long(flavour);
  let last = [0, 0], seam = 0, inside = 0;
  for (let n = 0; n < seconds / SIXTEENTH; n++) {
    const out = play(flavour);
    out.forEach((side, c) => {
      assert.equal(side.length, size);
      let sum = 0;
      for (let i = 0; i < side.length; i++) {
        assert.ok(Math.abs(side[i]) < 0.9);
        sum += side[i] ** 2;
        if (i) inside = Math.max(inside, Math.abs(side[i] - side[i - 1]));
      }
      seam = Math.max(seam, Math.abs(side[0] - last[c]));
      last[c] = side.at(-1);
      beats[n >> 2] = (beats[n >> 2] ?? 0) + sum;
    });
  }
  assert.ok(seam <= inside, "no click where one sixteenth meets the next");
  return beats.map((sum) => Math.sqrt(sum / (8 * size)));
}

test("the music never stops, through a whole round and into the next", () => {
  assert.ok(Math.min(...listen("deep", ROUND + 16)) > 0.02);
});

test("every mix plays without clipping", () => {
  for (const flavour in mixes) assert.ok(Math.min(...listen(flavour, RAIN / 6)) > 0.02, flavour);
});

test("the last stage leaves the music as it is, and only rounds off the hardest strokes", () => {
  for (const v of [-0.7, -0.2, 0, 0.5, 0.7]) assert.equal(soften(v, 0.7, 0.9), v);
  for (let v = 0.7, was = 0.69; v < 6; v += 0.05) { // up all the way, and never through the ceiling
    const now = soften(v, 0.7, 0.9);
    assert.ok(now >= was && now <= 0.9 && soften(-v, 0.7, 0.9) === -now, `${v}`);
    was = now;
  }
  for (const mix in mixes) {
    const play = track(rate), size = long(mix);
    let bent = 0;
    for (let n = 0; n < 384; n++) for (const side of play(mix)) for (const v of side) if (Math.abs(v) > 0.7) bent++;
    assert.ok(bent / (384 * 2 * size) < 0.01, `${mix}: ${bent}`);
  }
});

test("a note played by hand rings out before it ends", () => {
  for (const tone of [0, 12, 31]) for (const side of pluck(rate, tone)) assert.ok(Math.max(...side.slice(-rate / 200).map(Math.abs)) < 0.001);
});

/** Eight bars of a mix as the player renders it: how hard every quarter of a sixteenth sets in, whatever the tempo, and how loud each third of an octave is, in dB. */
function portrait(mix, rate = 48000) {
  const play = track(rate), mono = [];
  let step = 0;
  for (let n = 0; n < 256; n++) {
    const [left, right] = play(mix);
    step = left.length / 4;
    if (n >= 128) left.forEach((v, i) => mono.push(v + right[i]));
  }
  const attacks = [];
  for (let k = 0, was = 0; k < mono.length / step; k++) {
    let sum = 0;
    for (let j = Math.max(1, Math.round(k * step)); j < Math.round((k + 1) * step); j++) sum += (mono[j] - mono[j - 1]) ** 2;
    attacks.push(Math.max(0, Math.sqrt(sum) - was));
    was = Math.sqrt(sum);
  }
  const bands = Array.from({ length: 25 }, (_, k) => {
    const turn = (2 * Math.PI * 50 * 2 ** (k / 3)) / rate, a = Math.sin(turn) / 8.6, b = 2 * Math.cos(turn);
    let [x1, x2, y1, y2, sum] = [0, 0, 0, 0, 0];
    for (const x of mono) {
      const y = (a * (x - x2) + b * y1 - (1 - a) * y2) / (1 + a);
      [x2, x1, y2, y1] = [x1, x, y1, y];
      sum += y * y;
    }
    return 10 * Math.log10(sum);
  });
  return { attacks, bands };
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const centred = (list) => { const middle = mean(list); return list.map((v) => v - middle); };
const product = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);

test("every button is another band: other drums, another bass, another sound, and another tempo or another room", () => {
  const names = Object.keys(mixes), portraits = names.map((name) => portrait(name));
  names.forEach((a, i) => names.slice(i + 1).forEach((b, j) => {
    const [one, two] = [portraits[i], portraits[i + 1 + j]], [p, q] = [centred(one.attacks), centred(two.attacks)];
    const alike = product(p, q) / Math.sqrt(product(p, p) * product(q, q));
    const apart = Math.sqrt(mean(centred(one.bands.map((v, k) => v - two.bands[k])).map((v) => v * v)));
    assert.ok(alike < 0.85, `${a} and ${b} strike together: ${alike.toFixed(2)}`);
    assert.ok(apart > 1.5, `${a} and ${b} sound alike: ${apart.toFixed(1)} dB apart`);
    for (const part of ["kick", "snare", "hat", "bass"]) assert.notDeepEqual(mixes[a][part], mixes[b][part], `${a} and ${b} share a ${part}`);
    const room = ({ desk }) => desk.seconds * desk.room + desk.echo * desk.back, pace = mixes[a].sixteenth / mixes[b].sixteenth;
    if (Math.abs(pace - 1) < 0.03) assert.ok(Math.abs(Math.log2(room(mixes[a]) / room(mixes[b]))) > 1, `${a} and ${b} keep the same time in the same room`);
  }));
});

test("a button can be pressed at any moment: the band goes back to that sixteenth and plays on in the new mix", () => {
  for (const next of ["acid", "ambient", "garage", "jungle 0A1B"]) { // of the same pace, slower, limping, and off a sheet
    const pressed = track(rate), other = track(rate);
    for (let n = 0; n < 150; n++) { pressed("deep"); other("deep"); }
    const saved = pressed.save(), missed = Array.from({ length: 4 }, () => pressed("deep")[0]);
    pressed.load(saved);
    for (const was of missed) {
      const now = pressed(next);
      assert.deepEqual(now, other(next));
      assert.equal(now[0].length, long(next));
      assert.ok(Math.sqrt(mean(centred(Array.from(was, (v, i) => v - (now[0][i] ?? 0))).map((v) => v * v))) > 0.02, `${next} is heard at once`);
    }
  }
});

test("a band with a hand leaves out no note of its bass and its tune, keeps them low and short, and is never quite on the beat", () => {
  for (const mix of ["garage", "garage 3F2A", "garage B071"]) {
    const play = track(rate), { bass, line, key } = take(mix), size = long(mix), struck = [];
    for (let n = 0; n < 384; n++) {
      play(mix);
      for (const { name, at } of play.save().voices) { // the ones that began in this sixteenth
        if (name.startsWith("organ") && at <= size) struck.push([...name.split(" ").at(-1).split(",").map(Number), n + 1 - at / size]);
      }
    }
    const notes = struck.filter(([, held]) => held !== 28).sort((a, b) => a[2] - b[2]); // without those that only slip into another
    const has = (player, part, n) => (plays(player, n * SIXTEENTH, mix) && part[n % part.length]?.hit ? part[n % part.length].note : null);
    const written = Array.from({ length: 384 }, (_, n) => [n, has("bass", bass, n) ?? has("line", line, n)]).filter(([, note]) => note !== null);
    assert.ok(written.length > 100, mix);
    assert.deepEqual(notes.slice(0, written.length).map(([note]) => note), written.map(([, note]) => note + key), `${mix}: every note, in order`);
    for (const [note, held] of struck) assert.ok(55 * 2 ** (note / 12) < 120 && held < 180, `${mix}: ${note} held for ${held}`);
    const late = written.map(([n], i) => 1000 * (notes[i][2] - n) * take(mix).sixteenth), loose = Math.sqrt(mean(centred(late.filter((_, i) => written[i][0] % 2 === 0)).map((v) => v * v)));
    assert.ok(loose > 5 && loose < 15 && Math.max(...late.map(Math.abs)) < 70, `${mix}: ${loose.toFixed(1)} ms off the beat`);
  }
});

test("the five players are read off the music: up at a strike, down until the next, never more than 1", () => {
  for (const mix in mixes) {
    const peaks = {};
    let was = heard(0, mix);
    for (let t = 0; t < PHRASE; t += 0.005) {
      const now = heard(t, mix);
      for (const [player, level] of Object.entries(now)) {
        assert.ok(level >= 0 && level <= 1, `${player} in ${mix}: ${level}`);
        peaks[player] = Math.max(peaks[player] ?? 0, level);
        if (level > was[player] + 0.02) assert.ok(Math.abs(t - step(Math.round(t / SIXTEENTH), mix)) < 0.012, `${player} in ${mix} rises off the grid at ${t.toFixed(3)}`);
      }
      was = now;
    }
    assert.deepEqual(Object.keys(peaks), ["kick", "clap", "hat", "bass", "line"]);
    for (const player of ["kick", "clap", "hat", "bass", "line"]) assert.ok(peaks[player] > 0.6, `${player} in ${mix} never gets above ${peaks[player]}`);
  }
});

test("a letter is deepest along the middle of its strokes, and its outline is found between pixels", () => {
  const row = [0, 0, 1, 1, 1, 0.75, 0, 0, 0], deep = depth(Float32Array.from({ length: 9 * 20 }, (_, i) => row[i % 9]), 9);
  assert.deepEqual([...deep.slice(90, 98)], [-1.5, -0.5, 0.5, 1.5, 1.25, 0.25, -0.75, -1.75]);
});

/** Forty sheets of every band, spread over all the numbers there are. */
const sheets = Object.keys(mixes).flatMap((band) => Array.from({ length: 40 }, (_, i) => `${band} ${(i * 1637).toString(16).toUpperCase().padStart(4, "0")}`));

test("a sheet is its band in another key, on other chords, with another tune, and always the same for the same number", () => {
  for (const band in mixes) {
    const own = sheets.filter((name) => name.startsWith(`${band} `)).map(take), kinds = (what) => new Set(own.map((mix) => JSON.stringify(what(mix)))).size;
    assert.ok(kinds((mix) => mix.key) >= 5, `${band}: keys`);
    assert.ok(kinds((mix) => mix.sixteenth) >= 30, `${band}: tempos`);
    for (const part of ["harmony", "bass", "line"]) assert.ok(kinds((mix) => mix[part]) >= 30, `${band}: ${part}`);
    for (const mix of own) {
      assert.equal(mix.lead, mixes[band].lead);
      assert.deepEqual(mix.kit, mixes[band].kit);
      assert.ok(Math.abs(mix.sixteenth / mixes[band].sixteenth - 1) < 0.031);
      near(48000 * mix.sixteenth % 1, 0, `${band} does not end on a whole sample`);
    }
  }
  assert.deepEqual(take("acid 3F2A"), take("acid 3F2A"));
  assert.equal(take("acid"), mixes.acid);
});
const near = (v, to, what) => assert.ok(Math.min(Math.abs(v - to), Math.abs(1 - v - to)) < 1e-6, what);

test("no note of a tune grates against the chord or the bass under it, and all of them fit on the staves", () => {
  const grates = (a, b) => Math.abs(a - b) % 12 === 1;
  let struck = 0, grating = 0;
  for (const name of [...Object.keys(mixes), ...sheets]) {
    const { bass, chord, line } = take(name);
    for (let n = 0; n < 512; n++) {
      const tune = line[n % line.length], low = bass[n % bass.length];
      for (const { note } of [tune, low].filter(Boolean)) assert.ok(note >= -19 && note <= 26, `${name}, sixteenth ${n}: ${note}`);
      if (!tune?.hit) continue;
      const under = [...(chord.some(Boolean) ? chordAt(n, name).voices : []), ...(low ? [low.note] : [])];
      if (mixes[name]) assert.ok(!under.some((note) => grates(note, tune.note)), `${name}, sixteenth ${n}: ${tune.note} over ${under}`);
      struck++;
      if (under.some((note) => grates(note, tune.note))) grating++;
    }
  }
  assert.ok(grating / struck < 0.02, `${grating} of ${struck} grate`);
});

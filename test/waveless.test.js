import test from "node:test";
import assert from "node:assert/strict";
import { depth } from "../experiments/waveless/relief.js";
import { LOOSE, PHRASE, RAIN, ROUND, STRIKE, lights, place, plays, round, step, wet } from "../experiments/waveless/score.js";
import { passages, supply } from "../experiments/waveless/text.js";
import { mixes, track } from "../experiments/waveless/track.js";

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
  const onGrid = (t) => [0, 1].some((odd) => Math.abs(t - step(2 * Math.round((t / 0.125 - odd) / 2) + odd)) < 1e-6);
  for (const { letters, drops, clicks } of round(20, 0).phrases) {
    for (const { at } of [...drops, ...clicks]) assert.ok(onGrid(at) && at < PHRASE - 0.5, `${at}`);
    for (const letter of letters.filter((l) => l.cell)) {
      assert.ok(letter.lands < STRIKE);
      assert.ok(wet(letter, STRIKE - 0.01) <= 0.4 && wet(letter, STRIKE + 0.1) > 0.98 && wet(letter, LOOSE) < 0.15);
    }
  }
});

test("letters answer only players that are in", () => {
  for (let t = 0; t < ROUND; t += 0.37) {
    const lit = lights(t, true);
    assert.ok(Object.values(lit).every((v) => v >= 0 && v <= 1));
    if (t % PHRASE > 3 && !plays("chord", t) && !plays("chord", t - 2)) assert.ok(lit.E < 0.01, `E at ${t}`);
  }
});

const rate = 16000;
/** Renders `seconds` of music and returns the loudness of every beat, checking each sample on the way. */
function listen(flavour, seconds) {
  const scores = [], play = track(rate, (n) => (scores[n] ??= round(20, n))), beats = [];
  let last = [0, 0], seam = 0, inside = 0;
  for (let n = 0; n < seconds * 8; n++) {
    const out = play(flavour);
    out.forEach((side, c) => {
      assert.equal(side.length, rate / 8);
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
  return beats.map((sum) => Math.sqrt(sum / rate));
}

test("the music never stops, through a whole round and into the next", () => {
  assert.ok(Math.min(...listen("deep", ROUND + 16)) > 0.02);
});

test("every mix plays without clipping", () => {
  for (const flavour in mixes) assert.ok(Math.min(...listen(flavour, RAIN / 6)) > 0.02, flavour);
});

test("a letter is deepest along the middle of its strokes, and its outline is found between pixels", () => {
  const row = [0, 0, 1, 1, 1, 0.75, 0, 0, 0], deep = depth(Float32Array.from({ length: 9 * 20 }, (_, i) => row[i % 9]), 9);
  assert.deepEqual([...deep.slice(90, 98)], [-1.5, -0.5, 0.5, 1.5, 1.25, 0.25, -0.75, -1.75]);
});

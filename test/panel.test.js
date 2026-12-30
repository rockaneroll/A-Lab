import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { spread } from "../experiments/chladni/field.js";
import { cover, disc } from "../experiments/marble/ink.js";
import { landed } from "../experiments/prism/optics.js";
import { STEPS, bar } from "../experiments/waveless/bar.js";
import { mixes } from "../experiments/waveless/mixes.js";
import { BAR, ROUND, SIXTEENTH, plays } from "../experiments/waveless/score.js";
import { strike } from "../experiments/waveless/takes.js";
import { HEAD, SQUARE, CROSS, STEM, marks } from "../src/home/engrave.js";
import { experiments } from "../src/site.js";
import { compose, fours, place } from "../src/staff.js";

const near = (actual, expected, within, what = "") => assert.ok(Math.abs(actual - expected) <= within, `${what} ${actual} is not close to ${expected}`);
/** Every band as it stands, and two sheets of each. */
const played = Object.keys(mixes).flatMap((mix) => [mix, `${mix} 0A1B`, `${mix} F35D`]);
const all = (actual, expected, within) => { assert.equal(actual.length, expected.length); actual.forEach((v, i) => near(v, expected[i], within, `part ${i}:`)); };
const written = ({ data, count }) => Array.from({ length: count }, (_, i) => [...data.subarray(i * 7, i * 7 + 7)]);

test("every piece carries the title and the line it has on the home page", () => {
  experiments.forEach(({ slug, title, line }) => {
    const html = readFileSync(new URL(`../experiments/${slug}/index.html`, import.meta.url), "utf8");
    assert.ok(html.includes(`<title>${title} · A-Lab</title>`), slug);
    assert.ok(html.includes(`<h1>${title}</h1>\n      <p>${line}</p>`), slug);
  });
});

test("a panel's notes stand where its slider points, inside the staff", () => {
  const size = { width: 340, height: 78, columns: 16 }, list = marks();
  for (let i = 0; i < 16; i++) assert.ok(place(i, 16, 340) >= 12 && place(i, 16, 340) <= 328);
  near(place(1, 16, 340) - place(0, 16, 340), place(15, 16, 340) - place(14, 16, 340), 1e-9);
  compose(list, size, fours(Array.from({ length: 16 }, (_, i) => ({ rise: i / 15 }))), 5);
  const marksDrawn = written(list), heads = marksDrawn.filter((mark) => mark[4] === HEAD);
  assert.equal(heads.length, 16);
  for (const [x, y] of heads) assert.ok(x > 0 && x < 340 && y > 0 && y < 78);
  assert.ok(marksDrawn.some(([x0, , , , kind, , tone]) => kind === STEM && tone === 1 && Math.abs(x0 - place(5, 16, 340)) < 1e-3), "what the slider points at is marked");
  compose(list, size, []);
  assert.equal(list.count, 7, "an empty staff is its five lines and two ends");
});

test("sand is counted in the part of the plate it lies on", () => {
  const size = 80, plate = (inside) => Float32Array.from({ length: size * size }, (_, i) => (inside(i % size, Math.floor(i / size)) ? 64 : 0));
  all(spread(plate(() => true).map((v) => v / 2), size, 4), [0.5, 0.5, 0.5, 0.5], 1e-6);
  all(spread(plate((x) => x < 20), size, 4), [1, 0, 0, 0], 1e-6);
  all(spread(plate((x, y) => y < 20), size, 4, 1, 0.5), [0, 0, 0, 0], 1e-6); // only the middle of the plate is on the page
  all(spread(plate((x) => x < 40), size, 4, 0.5, 1), [1, 1, 0, 0], 1e-6);
});

test("ink covers as much of the sheet as its outline holds", () => {
  const sums = new Float64Array(4), square = [10, 10, 60, 10, 60, 60, 10, 60];
  cover(square, sums, 200, 100);
  all([...sums], [0.4, 0.1, 0, 0], 1e-9);
  cover([...square].reverse().flatMap((_, i, back) => (i % 2 ? [] : [back[i + 1], back[i]])), sums, 200, 100, 2);
  all([...sums], [1.2, 0.3, 0, 0], 1e-9); // the way round does not matter, the weight does
  const round = new Float64Array(5);
  cover(disc(100, 50, 40, 720), round, 200, 100);
  near(round.reduce((a, b) => a + b, 0) * 40 * 100, Math.PI * 40 ** 2, 10);
  const off = new Float64Array(2);
  cover([-50, -50, 300, -50, 300, 50, -50, 50], off, 200, 100);
  all([...off], [0.5, 0.5], 1e-9); // what hangs over the edge is not on the sheet
});

test("light is counted where it lands, and none of it twice", () => {
  const even = Array.from({ length: 1000 }, (_, i) => (i + 0.5) / 10);
  all(landed(even, 10, 100, 100), Array.from({ length: 10 }, (_, i) => (i % 9 ? 0.5 : 0.4375)), 0.01); // the ends lose what falls past them
  assert.deepEqual(landed([45, 45, 45, 45], 10, 100, 4), [0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0]);
  all(landed([48], 10, 100, 0.5), [0, 0, 0, 0, 0.7, 0.3, 0, 0, 0, 0], 1e-6); // a ray between two parts is shared
  assert.deepEqual(landed([-40, 180], 4, 100, 1), [0, 0, 0, 0]);
});

test("the bar on the panel is the bar being played, in every mix", () => {
  const list = marks(), size = { width: 340, height: 78, columns: STEPS };
  for (const mix of played) for (let first = 0; first < ROUND / SIXTEENTH; first += STEPS) {
    const { drums, tones } = bar(first + 7, mix), hits = (player) => Array.from({ length: STEPS }, (_, i) => plays(player, (first + i) * SIXTEENTH, mix) && strike(mix, player, first + i) > 0).filter(Boolean).length;
    compose(list, size, drums);
    const heads = written(list).filter(([, , , , kind]) => [HEAD, SQUARE, CROSS].includes(kind));
    const top = Array.from({ length: STEPS }, (_, i) => ["hat", "ride"].some((player) => plays(player, (first + i) * SIXTEENTH, mix) && strike(mix, player, first + i))).filter(Boolean).length;
    assert.equal(heads.length, hits("kick") + hits("snare") + top, `${mix}, sixteenth ${first}`);
    for (const { notes } of [...drums, ...tones]) for (const note of notes) if (note) assert.ok(note.rise >= 0 && note.rise <= 1 && note.lit === 0, `${mix}, sixteenth ${first}: ${note.rise}`);
  }
  near(STEPS * SIXTEENTH, BAR, 1e-9);
});

test("a note on the panel swells as it sounds, and never before", () => {
  for (const mix of played) for (let at = 0.5; at < STEPS; at++) {
    const { drums, tones } = bar(64, mix, at);
    for (const { from, notes } of [...drums, ...tones]) notes.forEach((note, i) => { if (note) assert.equal(note.lit > 0, from + i <= at, `${mix}, column ${from + i} at ${at}`); });
  }
});

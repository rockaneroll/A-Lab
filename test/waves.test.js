import test from "node:test";
import assert from "node:assert/strict";
import { mixes } from "../experiments/waveless/mixes.js";
import { PHRASE, ROUND, SIXTEENTH, degree, last, plays } from "../experiments/waveless/score.js";
import { take } from "../experiments/waveless/takes.js";
import { CLEAR, MOST, POINTS, lasts, reach, standing, waves } from "../experiments/waveless/waves.js";

const names = Object.keys(mixes), most = (wave) => wave.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
/** Seconds spread over the whole round, never twice at the same place of a step. */
const moments = Array.from({ length: 900 }, (_, i) => (i * ROUND) / 900 + 0.0037 * (i % 7));

test("a line is never thrown so far that it would touch a letter that stands", () => {
  assert.ok(MOST < CLEAR / 1.5, "the bend has to fade out within the room around the letter, 1.5 being its steepest");
  for (const mix of names) for (const t of moments) assert.ok(most(waves(t, mix)) <= MOST + 1e-6, `${mix} at ${t}`);
});

test("a kick bends the lines at once, and they lie straight again before the bar is over", () => {
  for (const mix of ["deep", "techno"]) {
    const kicks = Array.from({ length: 64 }, (_, i) => (PHRASE + (128 + i) * SIXTEENTH) + 0.002).filter((t) => { const { since, hit } = last("kick", t, mix); return hit && since < SIXTEENTH / 2; });
    assert.ok(kicks.length >= 8, `${mix} has a kick`);
    for (const t of kicks) assert.ok(most(waves(t, mix)) > 0.4 * reach(mix), `${mix} at ${t}`);
    // What is left at the end of a kick's run has no swing of the kick in it any more: hats alone.
    for (const t of kicks) {
      const end = t + 4 * SIXTEENTH, { since, hit } = last("kick", end, mix), snare = last("snare", end, mix);
      if ((!hit || since > 4 * SIXTEENTH) && (!snare.hit || snare.since > 4 * SIXTEENTH)) assert.ok(most(waves(end, mix)) < 0.12, `${mix} at ${end}`);
    }
  }
});

test("the page lies straight wherever no drum plays, and at the end of the last passage", () => {
  const drums = ["kick", "snare", "hat", "ride"];
  for (const mix of names) {
    for (const t of moments) if (drums.every((player) => { const { since, hit } = last(player, t, mix); return !hit || since > lasts(mix) * SIXTEENTH; })) assert.equal(most(waves(t, mix)), 0, `${mix} at ${t}`);
    for (let step = 330; step < 356; step++) assert.equal(most(waves(11 * PHRASE + step * SIXTEENTH, mix)), 0, `${mix}, step ${step}`);
  }
});

test("the filter lets long waves through and holds short ones back", () => {
  const rough = (wave) => wave.reduce((sum, v, i) => sum + (i ? Math.abs(v - wave[i - 1]) : 0), 0) / most(wave);
  const t = PHRASE + 128 * SIXTEENTH + 0.004, open = waves(t, "techno"), shut = waves(t, "techno", 0.2);
  assert.ok(most(open) > 0 && rough(shut) < 0.7 * rough(open));
});

test("a letter stands while a note of its name is played", () => {
  for (const mix of ["deep", "techno"]) {
    const band = take(mix); let seen = 0;
    for (const t of moments) {
      const firm = standing(t, mix), { n, since, hit } = last("bass", t, mix);
      for (const char of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") assert.ok(firm(char) >= 0 && firm(char) <= 1);
      if (!hit || !plays("bass", t, mix) || since > SIXTEENTH) continue;
      const name = ((band.bass[n % band.bass.length].note % 12) + 12) % 12;
      for (const char of "ABCDEFG") if (degree(char) === name) { assert.ok(firm(char) > 0.99, `${mix} at ${t}: ${char}`); seen++; }
    }
    assert.ok(seen > 20, `${mix} plays bass notes that have a letter`);
  }
});

test("the same second always looks the same", () => {
  for (const mix of names) { const t = 2 * PHRASE + 77.3 * SIXTEENTH; waves(t + 1, mix); assert.deepEqual(waves(t, mix), waves(t, mix)); assert.equal(waves(t, mix).length, POINTS); }
});

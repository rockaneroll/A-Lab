import test from "node:test";
import assert from "node:assert/strict";
import { PLAIN, RESET, TICK, jitter } from "../experiments/waveless/jitter.js";
import { mixes } from "../experiments/waveless/mixes.js";
import { dice } from "../experiments/waveless/dice.js";
import { PHRASE, RAIN, SIXTEENTH, STRIKE, heard, place, round } from "../experiments/waveless/score.js";
import { take } from "../experiments/waveless/takes.js";

const view = { column: (c) => c, row: (r) => r * 2.4, layer: (l) => 30 - l * 0.42, sky: -3, floor: 40 };
const { letters } = round(20, 0).phrases[3], page = letters.filter((l) => l.cell), t = STRIKE + 5; // the passage stands
const none = { kick: 0, clap: 0, hat: 0, bass: 0, line: 0 };
const even = ({ x, y, ...rest }) => ({ x: +x.toFixed(6), y: +y.toFixed(6), ...rest });
/** Where the letters are and how they are drawn. */
const see = (shake, list = letters) => list.map((l) => even(shake.look(l, t, view)));
/** One strike of one player, with a silent tick after it. */
function strike(shake, player, level = 1) {
  shake.tick({ ...none, [player]: level }, letters, t);
  const now = see(shake);
  shake.tick(none, letters, t);
  return now;
}
const home = letters.map((l) => even({ ...place(l, t, view), char: l.char, style: PLAIN, box: 0, bar: 0 }));
const differ = (a, b) => letters.filter((_, i) => JSON.stringify(a[i]) !== JSON.stringify(b[i]));

test("thirty times a second, a quarter of what is out of place goes back", () => {
  assert.equal(TICK, 1 / 30);
  assert.equal(RESET, 0.24);
  const shake = jitter(dice(5));
  let out = 0, still = 0;
  for (let k = 0; k < 600; k++) {
    shake.settle();
    shake.tick({ ...none, clap: 1 }, letters, t);
    out += differ(see(shake), home).length;
    shake.tick(none, letters, t);
    still += differ(see(shake), home).length;
  }
  assert.ok(out > 3000 && Math.abs(still / out - (1 - RESET)) < 0.02, `${still} of ${out} were still out`);
});

test("without a strike nothing moves, and in the end everything is home", () => {
  const shake = jitter(dice(5)), ringing = { kick: 0.5, clap: 0.9, hat: 0.3, bass: 0.7, line: 0.2 };
  for (const player in none) strike(shake, player);
  shake.tick(ringing, letters, t);
  for (let k = 0; k < 60; k++) shake.tick(ringing, letters, t); // a level that holds or falls is no strike
  const was = see(shake);
  for (let k = 0; k < 60; k++) shake.tick({ ...ringing, clap: 0.9 - k * 0.015 }, letters, t);
  assert.deepEqual(see(shake), was);
  shake.settle();
  assert.deepEqual(see(shake), home);
  assert.equal(shake.turned, false);
});

test("a kick sets the text another way than before, at once, on every size of page", () => {
  for (const columns of [14, 20, 30]) for (const { letters, source } of round(columns, 0).phrases) {
    const shake = jitter(dice(columns)), page = letters.filter((l) => l.cell);
    let was = see(shake, page), turned = shake.turned;
    for (let k = 0; k < 40; k++) {
      shake.tick({ ...none, kick: 1 }, letters, t);
      const now = see(shake, page);
      assert.notDeepEqual(now, was, source);
      assert.equal(shake.turned, !turned);
      const rows = {};
      for (const { x, y } of now) {
        assert.ok(x >= 0 && x <= columns - 1, `${source}: a letter leaves a page of ${columns}`);
        (rows[y] ??= []).push(x);
      }
      for (const row of Object.values(rows)) row.sort((a, b) => a - b).forEach((x, i) => assert.ok(!i || x - row[i - 1] > 0.999, `${source}: two letters in one place`));
      [was, turned] = [now, shake.turned];
      shake.tick(none, letters, t);
    }
  }
});

test("a clap catches whole words, all in one way, and a light stroke none", () => {
  const shake = jitter(dice(3));
  let words = 0;
  for (let k = 0; k < 400; k++) {
    shake.settle();
    const now = strike(shake, "clap"), caught = differ(now, home), styles = new Set(caught.map((l) => now[letters.indexOf(l)].style));
    assert.ok(styles.size <= 1 && !styles.has(PLAIN));
    const whole = new Set(caught.map((l) => l.word));
    assert.deepEqual(caught, page.filter((l) => whole.has(l.word)));
    words += whole.size;
    shake.settle();
    assert.deepEqual(strike(shake, "clap", 0.4), home);
  }
  const share = words / 400 / new Set(page.map((l) => l.word)).size;
  assert.ok(Math.abs(share - 0.24) < 0.03, `a word is caught ${share.toFixed(2)} of the time`);
});

test("a hat changes one letter, wherever it stands or lies", () => {
  const shake = jitter(dice(4));
  let signs = 0;
  for (let k = 0; k < 400; k++) {
    shake.settle();
    const now = strike(shake, "hat"), changed = differ(now, home), chars = new Set(changed.map((l) => l.char));
    assert.ok(chars.size <= 1);
    if (!changed.length) continue; // drawn as it was
    assert.deepEqual(changed, letters.filter((l) => chars.has(l.char)));
    assert.equal(new Set(changed.map((l) => { const { char, style } = now[letters.indexOf(l)]; return `${char} ${style}`; })).size, 1);
    if (!/[A-Z]/.test(now[letters.indexOf(changed[0])].char)) signs++;
  }
  assert.ok(signs > 12 && signs < 60, `${signs} signs in 400 hats`);
});

test("the bass frames every letter that stands, or none", () => {
  const shake = jitter(dice(6));
  let bare = 0;
  for (let k = 0; k < 400; k++) {
    const frames = new Set(strike(shake, "bass").filter((_, i) => letters[i].cell).map(({ box, bar }) => `${box} ${bar}`));
    assert.equal(frames.size, 1);
    if (frames.has("0 0")) bare++;
  }
  assert.ok(Math.abs(bare / 400 - 0.5) < 0.08);
});

test("no part of the page flashes more than three times in a second", () => {
  // A flash is a quarter of a 341 by 256 pixel part of the page going lighter and darker again. Here such a part is 8 cells by 3 rows.
  // How bright each way of drawing a letter is on average, and the bare ground, was measured on the page.
  const light = [0.27, 0.21, 0.27, 0.12, 0.4], ground = 0.03, [wide, tall] = [24, 7], { phrases } = round(wide, 0);
  for (const mix in mixes) {
    const shake = jitter(dice(1)), parts = [];
    for (let row = 0; row + 3 <= tall; row++) for (let column = 0; column + 8 <= wide; column++) {
      parts.push({ cells: Array.from({ length: 24 }, (_, i) => (row + Math.floor(i / 8)) * wide + column + (i % 8)), way: 0, turns: [] });
    }
    let was = new Array(wide * tall).fill(ground), most = 0, turns = 0, { turned } = shake;
    const pace = SIXTEENTH / take(mix).sixteenth; // a slower band takes longer to get through the same score
    for (let n = 0; n * TICK * pace < RAIN; n++) {
      const now = n * TICK * pace, k = Math.floor(now / PHRASE), { letters } = phrases[k], page = new Array(wide * tall).fill(ground);
      shake.tick(heard(now, mix), letters, now - k * PHRASE);
      if (shake.turned !== turned) [turned, turns] = [shake.turned, turns + 1];
      for (const l of letters) if (l.cell) {
        const { x, y, style } = shake.look(l, now - k * PHRASE, view), row = Math.round(y / 2.4), column = Math.min(wide - 1, Math.max(0, Math.round(x)));
        if (row >= 0 && row < tall) page[row * wide + column] = light[style];
      }
      const moved = page.map((v, i) => (Math.abs(v - was[i]) < 0.1 ? 0 : Math.sign(v - was[i])));
      was = page.map((v, i) => (moved[i] ? v : was[i]));
      for (const part of parts) {
        const up = part.cells.filter((i) => moved[i] > 0).length, down = part.cells.filter((i) => moved[i] < 0).length, way = up >= down ? 1 : -1;
        if (Math.max(up, down) < 6 || way === part.way) continue;
        part.way = way;
        part.turns = [...part.turns.filter((m) => (n - m) * TICK < 1), n];
        most = Math.max(most, Math.floor(part.turns.length / 2));
      }
    }
    assert.ok(turns > 200, `${mix}: the ground turned only ${turns} times`);
    assert.ok(most >= 1 && most <= 3, `${mix}: ${most} flashes in a second`);
  }
});

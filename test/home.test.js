import assert from "node:assert/strict";
import { test } from "node:test";
import { mixes } from "../experiments/waveless/mixes.js";
import { ear } from "../src/home/ear.js";
import { BAR, HEAD, STEM, lay, marks, ways, write } from "../src/home/engrave.js";
import { cells, letter, span } from "../src/home/figures.js";
import { dice } from "../experiments/waveless/dice.js";
import { grow } from "../src/home/gene.js";
import * as hands from "../src/home/hand.js";
import { RATIO, stand } from "../src/home/print.js";
import { score } from "../src/home/score.js";

const seeds = Array.from({ length: 60 }, (_, i) => i * 1093);
const paper = (gene, bands, band = 40) => {
  const columns = 4 * Math.ceil((span(bands - 2, gene) + 8) / 4), column = band * 0.21;
  return { width: columns * column, height: bands * band, columns, bands, column, band };
};
const quiet = { kick: 0, clap: 0, hat: 0, bass: 0, line: 0, loud: 0, struck: {}, playing: false, step: 0 };
const at = (step, struck = {}) => ({ ...quiet, playing: true, step, struck, ...Object.fromEntries(Object.keys(struck).map((name) => [name, 1])) });
const picture = ({ list }) => [...list.data.subarray(0, list.count * 7)].map((v) => +v.toFixed(3));
const kinds = ({ list }, kind) => Array.from({ length: list.count }, (_, i) => list.data.subarray(i * 7, i * 7 + 7)).filter((mark) => mark[4] === kind);

/** A sheet on which the letter has been written and has come to rest. */
function written(seed, bands = 18) {
  const gene = grow(seed), notes = score(gene, dice(seed)), grid = paper(gene, bands);
  notes.rule(grid);
  notes.spell(letter(grid, gene), 0, true);
  for (let i = 0; i < 4; i++) notes.update(1 / 30, quiet, false);
  return { gene, grid, notes };
}

test("the letter is its own mirror image, both legs weigh the same and it grows by one group a staff", () => {
  for (const seed of seeds) for (const bands of [10, 13, 18, 24]) {
    const gene = grow(seed), grid = paper(gene, bands), figure = letter(grid, gene), weigh = [0, 0];
    const rows = Array.from({ length: bands }, (_, r) => Array.from({ length: grid.columns }, (_, c) => figure(c, r)));
    let last = 0;
    for (const row of rows) {
      assert.deepEqual(row.map((part) => part >= 0), row.map((part) => part >= 0).reverse());
      for (const part of row) if (part === 0 || part === 1) weigh[part]++;
      const wide = row.findLastIndex((part) => part >= 0) - row.findIndex((part) => part >= 0) + 1;
      if (row.some((part) => part >= 0)) { assert.ok(!last || wide === last + 4); last = wide; }
    }
    assert.equal(weigh[0], weigh[1]);
    assert.ok(lay(grid, figure).every((group, i, all) => !group || all.filter((other) => other === group).length === 4), "only whole groups of four");
  }
});

test("a letter that does not fit leaves staves empty rather than run off the paper", () => {
  const gene = grow(7), grid = { ...paper(gene, 24), columns: 72 }, figure = letter(grid, gene);
  const rows = Array.from({ length: 24 }, (_, r) => Array.from({ length: 72 }, (_, c) => figure(c, r) >= 0));
  assert.ok(rows.every((row) => !row[0] && !row[71]));
  assert.ok(rows.filter((row) => row.some(Boolean)).length > 10);
});

test("at rest every head of a staff lies on one line, and the notes stand as far from the left as from the right", () => {
  for (const seed of seeds) {
    const { grid, notes } = written(seed), heads = kinds(notes, HEAD), rows = Map.groupBy(heads, ([, y]) => Math.floor(y / grid.band));
    assert.equal(rows.size, grid.bands - 2);
    for (const row of rows.values()) {
      assert.equal(new Set(row.map(([, y]) => y)).size, 1);
      const x = row.map(([x]) => x).sort((a, b) => a - b);
      x.forEach((left, i) => assert.ok(Math.abs(left + x.at(-1 - i) - grid.width) < 0.01));
    }
  }
});

test("sound puts the notes out of place, and in the silence after it they all go home", () => {
  for (const seed of seeds.slice(0, 4)) {
    const { notes } = written(seed), rest = picture(notes);
    let moved = 0;
    for (let n = 0; n < 64; n++) {
      notes.update(1 / 60, at(n, n % 4 ? { hat: true } : n % 8 ? { clap: true } : { kick: true, bass: true }), false);
      moved += picture(notes).join() !== rest.join();
    }
    assert.ok(moved > 60);
    for (let i = 0; i < 400; i++) notes.update(1 / 60, quiet, false);
    assert.deepEqual(picture(notes), rest);
  }
});

test("nothing jumps for someone who asks for less motion", () => {
  const { notes } = written(5), rest = picture(notes);
  for (let n = 0; n < 32; n++) notes.update(1 / 30, at(n, { kick: true, clap: true, bass: true }), true);
  assert.deepEqual(picture(notes), rest);
});

/** The same sheet with nothing on it, and a band that has just begun. */
function empty(seed, bands = 18) {
  const gene = grow(seed), notes = score(gene, dice(seed)), grid = paper(gene, bands);
  notes.rule(grid);
  let beat = 0;
  const play = (sixteenths) => { for (let i = 0; i < 8 * sixteenths; i++) { beat += 1 / 8; notes.update(0.015, { ...quiet, playing: true, beat, step: Math.floor(beat) }, false); } };
  play(0.5);
  return { notes, grid, figure: letter(grid, gene), play, heard: () => ({ ...quiet, playing: true, beat, step: Math.floor(beat) }) };
}
const heads = (notes) => kinds(notes, HEAD).map(([x, y]) => [x, y]);

test("the notes fall from the foot up, the top lands on the first beat of the second bar, and all stand where they belong", () => {
  for (const seed of seeds.slice(0, 12)) {
    const { notes, grid, figure, play, heard } = empty(seed), staves = Array.from({ length: grid.bands }, (_, r) => r).filter((r) => figure(grid.columns >> 1, r) >= 0 || Array.from({ length: grid.columns }, (_, c) => figure(c, r)).some((part) => part >= 0));
    const waits = (r) => notes.waits((r + 0.5) / grid.bands);
    assert.equal(kinds(notes, HEAD).length, 0);
    notes.drop(figure, heard());
    assert.ok(staves.every(waits));
    play(7);
    assert.ok(!waits(staves.at(-1)) && waits(staves[0]));
    const up = staves.map((r) => !waits(r));
    assert.deepEqual(up, up.toSorted(), "no staff is written before the one below it");
    play(7.5);
    assert.ok(waits(staves[0]), "not a moment before the beat");
    play(1);
    assert.ok(!staves.some(waits), "and not one after it");
    notes.spell(figure, 0);
    for (let i = 0; i < 200; i++) notes.update(1 / 30, quiet, false);
    const there = heads(written(seed).notes);
    assert.equal(heads(notes).length, there.length);
    assert.ok(heads(notes).every(([x, y], i) => Math.hypot(x - there[i][0], y - there[i][1]) < 0.1), "where they would stand had they been written there");
  }
});

test("leaving, the notes fall off and leave the staves empty, and whatever has just begun to fall can still be written", () => {
  const { notes, figure, play, heard } = empty(7);
  notes.spell(figure, 0);
  play(1);
  assert.ok(kinds(notes, HEAD).length > 0);
  notes.shed();
  play(2);
  const some = kinds(notes, HEAD).length;
  play(5);
  assert.ok(some > 0 && kinds(notes, HEAD).length === 0);
  assert.equal(kinds(notes, BAR).length, 5 * notes.grid.bands, "the paper stays");
  notes.drop(figure, heard());
  play(3);
  notes.shed();
  play(8);
  assert.equal(kinds(notes, HEAD).length, 0);
});

test("the paper is ruled before the eyes of the reader, and at once for someone who asks for less motion", () => {
  const long = (notes) => kinds(notes, BAR).reduce((sum, mark) => sum + mark[2] - mark[0], 0), widths = [];
  const { notes } = empty(7), whole = long(notes);
  notes.bare();
  for (let i = 0; i < 30; i++) { notes.update(1 / 30, quiet, false); widths.push(long(notes)); }
  assert.ok(widths[0] < 0.2 * whole && Math.abs(widths.at(-1) - whole) < 1);
  assert.deepEqual(widths, widths.toSorted((a, b) => a - b));
  notes.bare();
  notes.update(1 / 30, quiet, true);
  assert.ok(Math.abs(long(notes) - whole) < 1);
});

test("the page is read from the top, a staff to a bar, in A minor pentatonic", () => {
  for (const seed of seeds) {
    const { gene, grid, notes } = written(seed), bar = (r) => Array.from({ length: 16 }, (_, i) => notes.read(16 * r + i));
    assert.ok(bar(0).every((note) => note === null) && bar(grid.bands - 1).every((note) => note === null), "the first and the last staff are empty");
    const sung = bar(1).filter((note) => note !== null);
    assert.equal(sung.length, gene.beams === 2 ? 8 : 12);
    for (const note of sung) assert.ok([0, 3, 5, 7, 10].includes(note % 12) && note >= 12 && note <= 43);
    assert.deepEqual(bar(grid.bands + 1), bar(1));
  }
});

test("a press answers with the note under it, writes its group another way and scatters the ones beside it for a while", () => {
  const { notes } = written(3), [x, y] = kinds(notes, HEAD)[40];
  assert.equal(notes.touch(2, 2, "down"), null);
  assert.deepEqual(notes.hand, []);
  assert.ok(notes.touch(x, y, "down") >= 12);
  assert.equal(notes.hand.length, 1);
  assert.equal(notes.touch(x, y), null, "a note that still rings is not struck again by passing over it");
  const rest = () => { for (let i = 0; i < 400; i++) notes.update(1 / 60, quiet, false); return picture(notes); };
  notes.update(1 / 60, quiet, false);
  const wild = picture(notes), own = rest();
  assert.notDeepEqual(wild, own, "its neighbours were written another way as well");
  assert.deepEqual(rest(), own, "and are as they were");
});

test("a stroke writes every group on its way in one notation, and begun on one of them it takes them back", () => {
  const { grid, notes } = written(3), before = picture(notes), heads = kinds(notes, HEAD), foot = Math.max(...heads.map(([, y]) => y)), row = heads.filter(([, y]) => y === foot).map(([x]) => x);
  const stroke = () => { notes.touch(row[0], foot, "down", true); notes.touch(row[15], foot, "on", true); notes.touch(row[15], foot); };
  stroke();
  assert.equal(notes.hand.length, 4, "also those that the pointer has skipped");
  assert.equal(new Set(notes.hand.map(({ way }) => way)).size, 1);
  assert.ok(notes.hand.every(({ way }) => way !== ways[0]));
  const again = score(grow(3), dice(3), notes.hand);
  again.rule(grid);
  again.spell(letter(grid, grow(3)), 0, true);
  assert.deepEqual(again.hand, notes.hand);
  for (let i = 0; i < 400; i++) { notes.update(1 / 60, quiet, true); again.update(1 / 60, quiet, true); }
  assert.equal(again.list.count, notes.list.count, "the hand alone brings the sheet back");
  stroke();
  assert.deepEqual(notes.hand, []);
  for (let i = 0; i < 400; i++) notes.update(1 / 60, quiet, true);
  assert.equal(picture(notes).length, before.length);
});

test("the keyboard reaches every group, writes where it stands and says where that is", () => {
  const { notes } = written(3);
  assert.equal(notes.press(), null, "it has not come to the page yet");
  let at = notes.step(0, 0), groups = 0;
  assert.deepEqual([at.staff, at.group, at.way], [1, 1, null]);
  for (let staff = 1; staff <= at.staves; staff++) {
    for (let i = 0; i < 99; i++) at = notes.step(-1, 0);
    assert.deepEqual([at.staff, at.group], [staff, 1]);
    for (; at.group < at.groups; groups++) at = notes.step(1, 0);
    groups++;
    if (staff < at.staves) at = notes.step(0, 1);
  }
  assert.equal(groups * 4, kinds(notes, HEAD).length);
  assert.ok(notes.press() >= 12);
  const { way } = notes.step(0, 0);
  assert.ok(ways.includes(way));
  notes.step(-1, 0);
  notes.press(true);
  assert.equal(notes.step(0, 0).way, way, "Shift writes on in the same notation");
  notes.press();
  assert.equal(notes.hand.length, 1);
  notes.leave();
  assert.equal(notes.reached, false);
});

test("an address holds the sheet and all that is written on it, for a page of any size", () => {
  const { address, asked, rewrite, written: marked } = hands, toss = dice(7);
  for (const seed of seeds.slice(0, 20)) {
    const gene = grow(seed), sheet = (bands) => { const grid = paper(gene, bands); return [lay(grid, letter(grid, gene)), grid]; }, [cells, grid] = sheet(18);
    const begins = [...new Set(cells.filter(Boolean))].map(({ from }, i, all) => all[i] && cells.indexOf(all[i]) - (cells.indexOf(all[i]) % grid.columns) + from).filter(() => toss() < 0.4);
    let hand = [];
    for (const at of begins) hand = rewrite(hand, cells, grid, at, ways[1 + Math.floor(toss() * (ways.length - 1))]);
    const read = asked(address(gene, hand));
    assert.deepEqual(read, { seed, hand });
    assert.deepEqual([...marked(read.hand, cells, grid).keys()].sort((a, b) => a - b), [...begins].sort((a, b) => a - b));
    for (const bands of [10, 13, 24]) for (const at of marked(hand, ...sheet(bands)).keys()) assert.ok(sheet(bands)[0][at], "on a page of another size every one still stands on notes");
    for (const at of begins) hand = rewrite(hand, cells, grid, at, null);
    assert.deepEqual(hand, []);
  }
  assert.equal(address(grow(0xfdf8)), "#FDF8");
  assert.deepEqual(asked("#fdf8"), { seed: 0xfdf8, hand: [] });
  for (const other of ["", "#", "#wall", "#FDF", "#FDF8-", "#FDF8-ab", "#FDF80"]) assert.equal(asked(other), null, other);
});

test("where the letter of the poster stands is known, so that the one of the page can go there", () => {
  for (const seed of seeds) for (const bands of [10, 13, 18, 30]) {
    const { middle, foot, column } = stand(grow(seed), bands), wide = span(bands - 2, grow(seed)) * column;
    assert.ok(middle - wide / 2 > 0.04 && middle + wide / 2 < 0.96, `${seed} at ${bands}`);
    assert.ok(foot > 0.5 && foot < RATIO - 0.2);
  }
});

test("whatever way a group is written, it stays on its own staff", () => {
  const measures = { y0: 80, y1: 120, space: 5, column: 8.4 }, notes = (rise) => [0, 1, 2, 3].map((i) => ({ x: 20 + i * 8.4, rise: rise * (i / 3), lit: 0 }));
  for (const way of ways) for (const beams of [2, 3]) for (const rise of [0, 0.4, 1]) for (const load of [0, 1]) {
    const list = marks();
    write(list, way, notes(rise), { ...measures, beams, load });
    assert.ok(list.count > 0, way);
    for (let i = 0; i < list.count; i++) {
      const [, y0, , y1, kind, width] = list.data.subarray(i * 7, i * 7 + 7);
      const half = kind === BAR ? width / 2 : 0, [top, foot] = kind === BAR || kind === STEM ? [Math.min(y0, y1) - half, Math.max(y0, y1) + half] : [y0, y0];
      assert.ok(top >= 80 && foot <= 121, `${way}: ${top} to ${foot}`);
    }
  }
});

test("a shape given in pixels fills the cells it covers and keeps off the edge", () => {
  const grid = { columns: 20, bands: 10, column: 8, band: 40 }, figure = cells(grid, (x) => (x < 80 ? 0 : 1));
  assert.equal(figure(0, 5), -1);
  assert.equal(figure(5, 0), -1);
  assert.equal(figure(19, 5), -1);
  assert.equal(figure(9, 5), 0);
  assert.equal(figure(10, 5), 1);
});

test("notes are beamed in fours and none stands alone", () => {
  const row = (text) => lay({ columns: text.length, bands: 1 }, (c) => (text[c] === "x" ? 0 : -1)).map((group) => group?.from ?? ".").join("");
  assert.equal(row("xxxxxxxx.x.xx"), "00004444...bb".replace("bb", "1111"));
  assert.equal(row("xxxxx...."), "00000....");
});

test("a sheet is the same for the same number and differs from the next", () => {
  assert.deepEqual(grow(99), grow(99));
  assert.notDeepEqual(grow(99), grow(100));
  const played = seeds.map((seed) => grow(seed)), bands = new Set(played.map(({ mix }) => mix.split(" ")[0]));
  assert.deepEqual([...bands].sort(), Object.keys(mixes).sort());
  for (const { mix, name } of played) assert.equal(mix.split(" ")[1], name, "the number on the sheet is the number of its music");
});

test("the ear hears a strike once, when a level rises", () => {
  const levels = [{ kick: 0, hat: 0 }, { kick: 1, hat: 0 }, { kick: 0.6, hat: 0.5 }, { kick: 0.2, hat: 0.2 }, { kick: 0.9, hat: 0.1 }];
  let i = 0;
  const hear = ear({ levels: () => levels[i], now: () => i * 0.08625, playing: true });
  const heard = levels.map((_, k) => { i = k; return hear(); });
  assert.deepEqual(heard.map(({ struck }) => struck.kick), [false, true, false, false, true]);
  assert.deepEqual(heard.map(({ struck }) => struck.hat), [false, false, true, false, false]);
  assert.deepEqual(heard.map(({ step }) => step), [0, 1, 2, 3, 4]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { comb, disc, displace, drag, refine, strand, toSvg } from "../experiments/marble/ink.js";

function area(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length;
    sum += points[i] * points[j + 1] - points[j] * points[i + 1];
  }
  return Math.abs(sum) / 2;
}

const near = (actual, expected, share) => assert.ok(Math.abs(actual - expected) <= expected * share, `${actual} is not close to ${expected}`);

test("a new drop makes room without shrinking the ink around it", () => {
  const older = disc(0, 0, 50, 720);
  displace(older, 0, 0, 30);
  near(area(older), Math.PI * (50 ** 2 + 30 ** 2), 0.001); // the drop is inside it
  const beside = disc(200, 0, 40, 720);
  displace(beside, 0, 0, 60);
  near(area(beside), Math.PI * 40 ** 2, 0.001);
});

test("combing and drawing keep outlines finite, and combing keeps area", () => {
  let points = disc(100, 100, 60, 720);
  const before = area(points);
  for (let i = 0; i < 20; i++) { comb(points, 40, 6, i % 2 === 1); points = refine(points, 3); }
  near(area(points), before, 0.01);
  drag(points, 100, 100, 30, -10, 26);
  assert.ok(points.every(Number.isFinite));
});

test("a stylus carries the ink under it and leaves far ink alone", () => {
  const points = [100, 100, 126, 100, 400, 100];
  drag(points, 100, 100, 30, -10, 26);
  assert.deepEqual(points.slice(0, 2), [130, 90]);
  assert.ok(points[2] > 126 && points[2] < 156, "nearby ink follows part of the way");
  assert.deepEqual(points.slice(4), [400, 100]);
});

test("a drop on top of a point does not blow up", () => {
  const points = [10, 10, 20, 10, 20, 20];
  displace(points, 10, 10, 5);
  assert.ok(points.every(Number.isFinite));
});

test("refining closes long gaps and respects the limit", () => {
  const square = [0, 0, 100, 0, 100, 100, 0, 100];
  const fine = refine(square, 20);
  assert.equal(fine.length / 2, 20);
  assert.ok(refine(disc(0, 0, 5000, 400), 1, 500).length / 2 <= 500);
});

test("the saved file holds every blot in order", () => {
  const svg = toSvg([{ color: "#111", points: [0, 0, 1, 0, 1, 1] }, { color: "#eee", points: [2, 2, 3, 2, 3, 3] }], 40, 30, "#fff");
  assert.match(svg, /^<svg [^>]*viewBox="0 0 40 30">/);
  assert.deepEqual([...svg.matchAll(/<path fill="(#\w+)"/g)].map((m) => m[1]), ["#111", "#eee"]);
  assert.match(toSvg([], 40, 30, "#fff"), /<\/svg>$/);
});

test("a line hangs where it is put, as wide as asked", () => {
  const points = strand(100, 4, -50, 450);
  near(area(points), 4 * 500, 1e-9);
  assert.deepEqual([Math.min(...points.filter((_, i) => i % 2 === 0)), Math.max(...points.filter((_, i) => i % 2 === 0))], [98, 102]);
});

test("a sideways comb moves points along x only", () => {
  const points = [10, 0, 10, 40, 10, 80];
  comb(points, 40, 6, true);
  assert.deepEqual(points, [16, 0, 4, 40, 16, 80]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { amplitude, knock, modes, scatter, shake, weigh } from "../experiments/chladni/field.js";

function seeded(seed = 7) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}
const inside = (grains) => grains.every((v) => v >= 0 && v <= 1);
const unrest = (grains, mode) => {
  let sum = 0;
  for (let i = 0; i < grains.length; i += 2) sum += Math.abs(amplitude(mode, grains[i], grains[i + 1]));
  return sum / (grains.length / 2);
};

test("pitch climbs from mode to mode", () => {
  assert.ok(modes.length > 20);
  modes.slice(1).forEach((mode, i) => assert.ok(mode.hz >= modes[i].hz));
});

test("grains gather on the still lines of every mode and stay on the plate", () => {
  for (const mode of modes) {
    const random = seeded();
    const grains = scatter(1500, random);
    const before = unrest(grains, mode);
    for (let i = 0; i < 400; i++) shake(grains, mode, random);
    const after = unrest(grains, mode);
    assert.ok(after < before * 0.35, `${mode.m}:${mode.n} went from ${before.toFixed(2)} to ${after.toFixed(2)}`);
    assert.ok(inside(grains), `${mode.m}:${mode.n} lost grains`);
  }
});

test("a knock clears the spot it hits and nothing beyond its reach", () => {
  const random = seeded();
  const grains = scatter(4000, random);
  const before = grains.slice();
  for (let i = 0; i < 10; i++) knock(grains, 0.5, 0.5, 0.1, 0.07, random);
  let left = 0;
  for (let i = 0; i < grains.length; i += 2) {
    if (Math.hypot(before[i] - 0.5, before[i + 1] - 0.5) > 0.1) assert.equal(grains[i], before[i]);
    if (Math.hypot(grains[i] - 0.5, grains[i + 1] - 0.5) < 0.06) left++;
  }
  assert.ok(left < 5, `${left} grains left`);
  assert.ok(inside(grains));
});

test("sand is weighed where it lies, and an even spread weighs 32", () => {
  const depth = new Uint8Array(100), even = Float32Array.from({ length: 800 }, (_, i) => (i % 2 ? ((i >> 1) % 10) + 0.5 : ((i / 20) | 0) % 10 + 0.5) / 10);
  for (let i = 0; i < 60; i++) weigh(even, depth, 10);
  assert.ok(depth.every((v) => v === 32), `${depth}`);
  for (let i = 0; i < 60; i++) weigh(new Float32Array(800).fill(0.25), depth, 10);
  assert.equal(depth[2 * 10 + 2], 255);
  assert.equal(depth.filter(Boolean).length, 1);
});

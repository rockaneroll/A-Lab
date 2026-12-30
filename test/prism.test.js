import assert from "node:assert/strict";
import { test } from "node:test";
import { band, bend, index, trace } from "../experiments/prism/optics.js";

function polygon(sides, r) {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const heading = ({ path }) => { const [[a, b], [c, d]] = path.slice(-2); return Math.atan2(d - b, c - a); };

test("surfaces follow Snell's law and keep directions unit length", () => {
  for (const degrees of [5, 30, 60, 85]) {
    const a = (degrees * Math.PI) / 180;
    const [dx, dy, kind] = bend(Math.sin(a), Math.cos(a), [0, -1], 1.5);
    assert.equal(kind, "t");
    close(Math.hypot(dx, dy), 1);
    close(Math.sin(a), 1.5 * dx);
  }
});

test("light too steep to leave the glass is reflected", () => {
  const steep = Math.asin(1 / 1.5) + 0.05;
  const [dx, dy, kind] = bend(Math.sin(steep), -Math.cos(steep), [0, -1], 1.5);
  assert.equal(kind, "r");
  close(dx, Math.sin(steep));
  close(dy, Math.cos(steep));
});

test("a parallel-sided block shifts a ray but does not turn it", () => {
  const block = { x: 0, y: 0, turn: Math.PI / 4 + 0.3, corners: polygon(4, 100) };
  const ray = trace(-300, 10, 1, 0, index(550), [block]);
  assert.equal(ray.path.length, 4);
  assert.deepEqual(ray.inside, [false, true, false]);
  close(heading(ray), 0);
  assert.ok(Math.abs(ray.path.at(-1)[1] - 10) > 1);
});

test("a triangle turns violet more than red", () => {
  const triangle = { x: 0, y: 0, turn: 0.12, corners: polygon(3, 100) };
  const angle = (nm) => Math.abs(heading(trace(-300, -20, Math.cos(-0.05), Math.sin(-0.05), index(nm), [triangle])));
  assert.ok(index(420) > index(660));
  assert.ok(angle(420) > angle(540) && angle(540) > angle(660));
});

test("a lens crosses parallel rays, and rays always stop", () => {
  const lens = { x: 0, y: 0, r: 50 };
  const above = heading(trace(-200, -15, 1, 0, index(550), [lens]));
  close(above, -heading(trace(-200, 15, 1, 0, index(550), [lens])));
  assert.ok(above > 0);
  assert.ok(trace(0, 0, 1, 0.2, index(550), [{ x: 0, y: 0, turn: 0, corners: polygon(3, 50) }]).path.length <= 16);
});

test("glass that bends nothing leaves every ray straight", () => {
  const glasses = [{ x: 0, y: 0, r: 50 }, { x: 160, y: 20, turn: 0.4, corners: polygon(3, 70) }];
  for (const y of [-40, -10, 0, 25]) for (const [, at] of trace(-300, y, 1, 0, 1, glasses).path) close(at, y);
});

test("the light lets all of the band through from above, its low end from the right and its high end from the left", () => {
  assert.deepEqual(band(0), [1, 0, 0]);
  let last = [1, 0];
  for (let slant = 0.1; slant <= 1; slant += 0.1) {
    const [cut, bite, none] = band(-slant), [open, peak, low] = band(slant);
    assert.ok(cut < last[0] && low > last[1], "further aside there is always less of it");
    assert.deepEqual([none, open], [0, 1]);
    for (const share of [cut, bite, peak, low]) assert.ok(share > 0 && share <= 1);
    last = [cut, low];
  }
  assert.ok(60 * 250 ** last[0] < 300 && 40 * 45 ** last[1] > 1500, "at the far ends nobody can miss it");
});

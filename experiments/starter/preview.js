// The piece at the size of a stamp, for the home page. draw() is all it needs. `say` answers a few live words
// to stand beside it, and `shape` what the notes of the home page spell when it is pointed at.
import { lines } from "../../src/lines.js";

export function preview(canvas) {
  const view = lines(canvas, `
uniform vec2 uAt;
vec2 field(vec2 p) {
  float near = max(0.7 - length(p - uAt), 0.0);
  return vec2(-1.3 * near, smoothstep(0.0, 0.1, near));
}`);
  return {
    draw: ({ dt, time, open }) => view?.draw({ uAt: [0.3 * Math.sin(time), 0.2 * Math.sin(time * 1.3)] }, open, dt),
  };
}

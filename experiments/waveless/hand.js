// What a hand does and a machine does not. All of it depends on the sixteenth alone, so it can be asked for in any order
// and is the same again when the band is taken back to an earlier moment.
import { dice } from "./dice.js";

/** One draw of a bell-shaped kind: around 0, two thirds of the time less than 1 away. */
export function draw(toss) {
  let sum = -3;
  for (let i = 0; i < 6; i++) sum += toss();
  return sum * Math.SQRT2;
}

/** How a hand leans through a bar, in milliseconds: it drags behind the middle and hurries into the next one. */
const LEAN = [0, 2, 4, -2, 3, -3, 0, -1, 16, 14, -6, 3, 3, -11, -6, -3];
/** How late the hand is on sixteenth n, in seconds: the lean, a wandering that carries over from note to note, and a slip of its own on each. */
export function slip(n) {
  let wander = 0;
  for (let k = 24; k >= 0; k--) wander = 0.93 * wander + 0.37 * draw(dice(n - k));
  return (LEAN[n % 16] + 6.3 * (wander + draw(dice(n + 0.5e9)))) / 1000;
}

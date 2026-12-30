// What may differ from one visit to the next, and by how much.
import { mixes } from "../../experiments/waveless/mixes.js";

const limits = {
  leg: [0.19, 0.26], // how wide both legs are, in heights of the letter
  bar: [0.5, 0.6],   // how far down the bar sits
  run: [0.24, 0.38], // how fast a melody turns along a staff
  climb: [0.35, 1.1], // and from staff to staff
  bend: [1.2, 2.2],  // how far it strays from a plain wave
};

/** A number from 0 to 1, the same ones in the same order for the same seed. */
export const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Everything one sheet decides, from its number: the cut of the letter, its melody and the band that plays it. */
export function grow(seed) {
  const toss = dice(seed), gene = { seed, name: seed.toString(16).toUpperCase().padStart(4, "0") };
  for (const [key, [a, b]] of Object.entries(limits)) gene[key] = a + (b - a) * toss();
  gene.beams = toss() < 0.5 ? 2 : 3;
  gene.start = 6 * toss();
  gene.mix = Object.keys(mixes)[Math.floor(toss() * 3)];
  return gene;
}

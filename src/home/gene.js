// What may differ from one visit to the next, and by how much.
import { dice } from "../../experiments/waveless/dice.js";
import { mixes } from "../../experiments/waveless/mixes.js";

const limits = {
  leg: [0.19, 0.26], // how wide both legs are, in heights of the letter
  bar: [0.5, 0.6],   // how far down the bar sits
  run: [0.24, 0.38], // how fast a melody turns along a staff
  climb: [0.35, 1.1], // and from staff to staff
  bend: [1.2, 2.2],  // how far it strays from a plain wave
};

/**
 * Everything one sheet decides, from its number: the cut of the letter, its melody, the band that plays it, and with
 * the number after its name also the key, the pace, the chords and the tune that band plays: see takes.js.
 */
export function grow(seed) {
  const toss = dice(seed), gene = { seed, name: seed.toString(16).toUpperCase().padStart(4, "0") };
  for (const [key, [a, b]] of Object.entries(limits)) gene[key] = a + (b - a) * toss();
  gene.beams = toss() < 0.5 ? 2 : 3;
  gene.start = 6 * toss();
  const bands = Object.keys(mixes);
  gene.mix = `${bands[Math.floor(toss() * bands.length)]} ${gene.name}`;
  return gene;
}

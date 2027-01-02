// What may differ from one visit to the next, and by how much.
import { dice } from "../../experiments/waveless/dice.js";
import { mixes } from "../../experiments/waveless/mixes.js";
import { take } from "../../experiments/waveless/takes.js";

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

/** How high the melody of a sheet stands in a cell, 0 to 1. It moves on with `wave` while the band plays. */
export const melody = (gene) => (c, r, wave = gene.start) =>
  0.5 + 0.5 * Math.sin(c * gene.run + r * gene.climb + wave + gene.bend * Math.sin(c * 0.07 + r * 0.35 + wave * 0.6));

/** A name as it is written at the head of a sheet: "Garage 3F2A". */
export const title = (mix) => mix[0].toUpperCase() + mix.slice(1);

const KEYS = ["A", "B flat", "B", "C", "C sharp", "D", "E flat", "E", "F", "F sharp", "G", "A flat"];
/** What the band makes of a sheet: its key, in words, and how many beats it plays in a minute. */
export function reading(mix) {
  const { key, sixteenth, major } = take(mix), home = key + (major ? 3 : 0); // the same seven notes, heard from the third of them
  const name = KEYS[((home % 12) + 12) % 12];
  return { key: major ? `${name.replace("C sharp", "D flat")} major` : `${name} minor`, pace: Math.round(15 / sixteenth) };
}

// Turns the levels of a player into what has just been struck.
import { SIXTEENTH } from "../../experiments/waveless/score.js";

/** Call once a frame. Answers the levels, the sixteenth being heard, how far on it is, and which players have struck since the last call. */
export function ear(music) {
  let was = {};
  return () => {
    const levels = music.levels(), struck = {};
    for (const name in levels) struck[name] = levels[name] > (was[name] ?? 0) + 0.02; // a level only falls until the next strike
    was = levels;
    const beat = music.now() / SIXTEENTH;
    return { ...levels, struck, playing: music.playing, beat, step: Math.floor(beat) };
  };
}

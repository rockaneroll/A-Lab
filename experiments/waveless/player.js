import { soften } from "./effects.js";
import { ROUND, SIXTEENTH, heard, tune } from "./score.js";
import { track } from "./track.js";
import { pluck } from "./voices.js";

const RATE = 48000; // a sixteenth is then a whole number of samples
const GRAINS = 4; // loudness readings to a sixteenth
const AHEAD = 1; // seconds of music kept ready
const QUIET = { kick: 0, clap: 0, hat: 0, bass: 0, line: 0, loud: 0 };

/** Streams the band into the speakers. */
export function player() {
  let audio, band, gate, level, origin = 0;
  let queue = []; // the sixteenths handed to the speakers and not yet heard to the end
  let next = 0; // the first sixteenth not handed over yet
  let wanted = false; // whether someone has asked for music
  const notes = {};
  const tuneUp = () => (band ??= track(RATE));
  setTimeout(tuneUp, 50); // after the first frame, so the page shows at once

  function open() {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // sounds even with the iPhone's mute switch on
    audio = new AudioContext({ sampleRate: RATE });
    gate = new BiquadFilterNode(audio, { type: "lowpass", frequency: RATE / 2, Q: 0 });
    level = new GainNode(audio);
    // The band and a hand's notes on top of it can add up to more than a speaker takes. Rounded off, they never crackle.
    const curve = Float32Array.from({ length: 4097 }, (_, i) => soften(i / 1024 - 2, 0.9, 1));
    gate.connect(level).connect(new GainNode(audio, { gain: 0.5 })).connect(new WaveShaperNode(audio, { curve })).connect(audio.destination);
  }

  function sound([left, right], at, gain = 1) {
    const buffer = audio.createBuffer(2, left.length, RATE);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const source = new AudioBufferSourceNode(audio, { buffer });
    source.connect(new GainNode(audio, { gain })).connect(gate);
    source.start(at);
    return source;
  }

  const start = (n) => origin + n * SIXTEENTH;

  /**
   * Keeps music ready, enough for a row of slow frames. A button takes back what has not begun, so it is heard no later
   * for that. At most four sixteenths are made at a time, so that no frame has to wait for more.
   */
  function feed() {
    if (!self.playing) return;
    tuneUp(); // before the clock is read: the first time it takes as long as a sixteenth
    if (start(next) < audio.currentTime + 0.01) origin = Math.ceil((audio.currentTime + 0.1) * RATE) / RATE - next * SIXTEENTH;
    for (let made = 0; made < 4 && start(next) < audio.currentTime + AHEAD; made++) {
      const saved = band.save(), sides = band(self.mix);
      queue.push({ n: next, mix: self.mix, saved, loud: loudness(sides), source: sound(sides, start(next)) });
      next++;
    }
    const now = self.now();
    queue = queue.filter(({ n }) => (n + 2) * SIXTEENTH > now);
  }
  setInterval(feed, 60);

  /** Takes back every sixteenth that has not begun, so that a button is heard from the very next one. */
  function rewind() {
    const at = queue.findIndex(({ n }) => start(n) > audio.currentTime + 0.01);
    if (at < 0) return;
    for (const { source } of queue.slice(at)) source.disconnect();
    band.load(queue[at].saved);
    next = queue[at].n;
    queue.length = at;
  }

  /** The sixteenth in the listener's ears. */
  const present = () => { const n = Math.floor(self.now() / SIXTEENTH); return queue.find((q) => q.n === n); };

  const self = {
    mix: "deep",
    /** Whether it can be heard. A browser may hold the sound back until someone presses something. */
    get playing() { return wanted && audio?.state === "running"; },
    /** When each letter was last called by hand, in seconds of music. */
    called: {},
    /** Seconds of music heard so far. */
    now: () => (audio ? Math.max(0, audio.currentTime - origin - (audio.outputLatency || 0)) : 0),
    /** The mix being heard, which follows the button within one sixteenth. */
    heard: () => present()?.mix ?? self.mix,
    /**
     * What is being heard, for a picture to follow, every value from 0 to 1. `kick`, `clap`, `hat`, `bass` and
     * `line` jump as high as that player strikes and fall back to 0 as it rings out; `line` is whatever sings on
     * top, the acid line, the chords or the solo. `loud` is how loud the whole band is. All are 0 while nothing plays.
     */
    levels() {
      if (!self.playing) return QUIET;
      const now = self.now(), loud = present()?.loud[Math.floor(((now / SIXTEENTH) % 1) * GRAINS)] ?? 0;
      return { ...heard(now % ROUND, self.heard()), loud };
    },
    play(on, mix = self.mix) {
      const turned = mix !== self.mix;
      wanted = on;
      self.mix = mix;
      if (!audio) open();
      if (!on) return void audio.suspend();
      if (turned) rewind();
      audio.resume().then(feed, () => {}); // held back, it answers late, never or with a no: ask again from a press
      if (turned) feed();
    },
    /** The first sixteenth that has not begun. */
    next: () => Math.ceil((audio.currentTime - origin) / SIXTEENTH),
    /** Plays a note, in semitones above A2, on sixteenth n, and then its echoes. */
    pluck(semitones, n = self.next(), gain = 0.28, echoes = 3) {
      const note = (notes[semitones] ??= pluck(RATE, semitones));
      for (let i = 0; i <= echoes; i++) sound(note, start(n + i * 3), gain * 0.42 ** i);
    },
    /** Plays a letter's own note. */
    call(char) {
      const n = self.next();
      self.pluck(tune(char), n);
      self.called[char] = n * SIXTEENTH;
    },
    /** Slides a low-pass filter over everything. `cut` runs from the lowest note to the highest, `bite` is its peak; both 0 to 1. */
    filter(cut, bite) {
      gate.frequency.setTargetAtTime(cut >= 1 ? RATE / 2 : 60 * 250 ** cut, audio.currentTime, 0.03);
      gate.Q.setTargetAtTime(12 * bite, audio.currentTime, 0.03);
      level.gain.setTargetAtTime(10 ** (-0.54 * bite), audio.currentTime, 0.03);
    },
  };
  return self;
}

/** How loud each quarter of a sixteenth is, 0 to 1. */
function loudness([left, right]) {
  const size = left.length / GRAINS;
  return Array.from({ length: GRAINS }, (_, k) => {
    let sum = 0;
    for (let i = k * size; i < (k + 1) * size; i++) sum += left[i] ** 2 + right[i] ** 2;
    return Math.min(1, Math.sqrt(sum / size / 2) * 2);
  });
}

import { soften } from "./effects.js";
import { ROUND, SIXTEENTH, heard, tune } from "./score.js";
import { take } from "./takes.js";
import { track } from "./track.js";
import { pluck } from "./voices.js";

const RATE = 48000;
const GRAINS = 4; // loudness readings to a sixteenth
/** Seconds of music kept ready, and how many sixteenths are made in one go. Behind other tabs a page is woken only once a second. */
const stock = () => (document.hidden ? { ahead: 4, most: 64 } : { ahead: 1, most: 4 });
const QUIET = { kick: 0, clap: 0, hat: 0, bass: 0, line: 0, loud: 0 };

let only;
/** The player of this visit. All pages share one, see walk.js; `mix` is who plays on it if nobody has played yet. */
export const player = (mix) => globalThis.frameElement?.lab?.player(mix) ?? (only ??= create(mix));

/** A moment of silence, to find out whether a browser lets sound begin before anyone has pressed anything. */
const SILENCE = "data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA";

/** Streams the band into the speakers. */
function create(mix = "deep") {
  let audio, band, floor, gate, level;
  let queue = []; // the sixteenths handed to the speakers and not yet heard to the end
  let next = 0, due = 0; // the first sixteenth not handed over yet, and the sample it begins with
  let wanted = false; // whether someone has asked for music
  let free = false; // whether it may begin without a press
  const notes = {};
  const tuneUp = () => (band ??= track(RATE));
  setTimeout(tuneUp, 50); // after the first frame, so the page shows at once
  const tabs = new BroadcastChannel("band"); // of two tabs, the one that began last is heard
  let began = 0;
  tabs.onmessage = ({ data }) => { if (data > began) self.play(false); };

  function open() {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // sounds even with the iPhone's mute switch on
    audio = new AudioContext({ sampleRate: RATE });
    gate = new BiquadFilterNode(audio, { type: "lowpass", frequency: RATE / 2, Q: 0 });
    floor = new BiquadFilterNode(audio, { type: "highpass", frequency: 10, Q: 0 });
    level = new GainNode(audio);
    // The band and a hand's notes on top of it can add up to more than a speaker takes. Rounded off, they never crackle.
    const curve = Float32Array.from({ length: 4097 }, (_, i) => soften(i / 1024 - 2, 0.9, 1));
    floor.connect(gate).connect(level).connect(new GainNode(audio, { gain: 0.5 })).connect(new WaveShaperNode(audio, { curve })).connect(audio.destination);
  }

  function sound([left, right], at, gain = 1) {
    const buffer = audio.createBuffer(2, left.length, RATE);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const source = new AudioBufferSourceNode(audio, { buffer });
    source.connect(new GainNode(audio, { gain })).connect(floor);
    source.start(at);
    return source;
  }

  /** When sixteenth n begins, by the speakers' clock. Those still to be made are taken to be as long as the band has them now. */
  const start = (n) => queue.find((q) => q.n === n)?.at ?? due / RATE + (n - next) * take(self.mix).sixteenth;

  /**
   * Keeps music ready, enough for a row of slow frames. A button takes back what has not begun, so it is heard no later
   * for that. While the page is seen, few sixteenths are made at a time, so that no frame has to wait for more.
   */
  function feed() {
    if (!self.playing) return;
    tuneUp(); // before the clock is read: the first time it takes as long as a sixteenth
    if (due / RATE < audio.currentTime + 0.01) due = Math.ceil((audio.currentTime + 0.1) * RATE);
    const { ahead, most } = stock();
    for (let made = 0; made < most && due / RATE < audio.currentTime + ahead; made++) {
      const saved = band.save(), sides = band(self.mix), at = due / RATE;
      const source = sound(sides, at);
      source.onended = feed; // behind other tabs a timer may sleep for a minute; what has been heard to its end still calls
      queue.push({ n: next++, mix: self.mix, at, long: sides[0].length / RATE, saved, loud: loudness(sides), source });
      due += sides[0].length;
    }
    const now = ears();
    queue = queue.filter(({ at, long }) => at + 2 * long > now);
  }
  setInterval(feed, 60);
  document.addEventListener("visibilitychange", feed);

  /**
   * Takes back every sixteenth that has not begun, so that a button is heard from the very next one. What another band
   * strikes first takes a while to make: that is done ahead, while the old band plays on.
   */
  function rewind() {
    const coming = () => queue.findIndex((q) => q.at > audio.currentTime + 0.01);
    const first = coming(), last = band?.save();
    if (first < 0) return;
    band.load(queue[first].saved);
    for (let i = 0; i < 4; i++) band(self.mix);
    band.load(last);
    const at = coming();
    if (at < 0) return;
    for (const { source } of queue.slice(at)) source.disconnect();
    band.load(queue[at].saved);
    next = queue[at].n;
    due = Math.round(queue[at].at * RATE);
    queue.length = at;
  }

  /** What the speakers' clock says of the moment in the listener's ears. */
  const ears = () => audio.currentTime - (audio.outputLatency || 0);
  /** The sixteenth in the listener's ears. */
  const present = () => { const now = ears(); return queue.find(({ at, long }) => at <= now && now < at + long); };

  const self = {
    mix,
    /** Whether someone has said stop. */
    quiet: false,
    /** Whether it can be heard. A browser may hold the sound back until someone presses something. */
    get playing() { return wanted && audio?.state === "running"; },
    /** When each letter was last called by hand, in seconds of music. */
    called: {},
    /** How far the music has been heard, in the seconds of the score: they are all alike there, whatever the pace of the band. */
    now() {
      if (!audio) return 0;
      const clock = ears(), q = queue.findLast(({ at }) => at <= clock) ?? queue[0];
      return (q ? q.n + Math.min(1, Math.max(0, (clock - q.at) / q.long)) : next) * SIXTEENTH;
    },
    /** The mix being heard, which follows the button within one sixteenth. */
    heard: () => (audio && present()?.mix) || self.mix,
    /**
     * What is being heard, for a picture to follow, every value from 0 to 1. `kick`, `clap`, `hat`, `bass` and
     * `line` jump as high as that player strikes and fall back to 0 as it rings out; `line` is whatever sings on
     * top, the acid line, the chords or the solo. `loud` is how loud the whole band is. All are 0 while nothing plays.
     */
    levels() {
      if (!self.playing) return QUIET;
      const now = self.now(), q = present(), loud = q?.loud[Math.floor(((ears() - q.at) / q.long) * GRAINS)] ?? 0;
      return { ...heard(now % ROUND, self.heard()), loud };
    },
    play(on, mix = self.mix) {
      const turned = mix !== self.mix;
      wanted = on;
      self.mix = mix;
      if (on && !audio) {
        // Speakers opened before a press make a browser complain in its console. So silence goes ahead, and the band follows where that may play.
        if (navigator.userActivation?.hasBeenActive === false && !free) return void new Audio(SILENCE).play().then(() => { free = true; if (wanted && !audio) self.play(true); }, () => {});
        open();
      }
      if (turned && audio) rewind();
      if (!on) return void audio?.suspend();
      // Held back, it answers late, never or with a no: ask again from a press.
      audio.resume().then(() => {
        if (!self.playing) return;
        tabs.postMessage(began = performance.timeOrigin + performance.now());
        feed();
      }, () => {});
      if (turned) feed();
    },
    /** The first sixteenth that has not begun. */
    next: () => queue.find(({ at }) => at >= audio.currentTime)?.n ?? next,
    /** Plays a note, in semitones above A2 and moved to the key of the band, on sixteenth n, and then its echoes. */
    pluck(semitones, n = audio && self.next(), gain = 0.28, echoes = 3) {
      if (!audio) return;
      const height = semitones + take(self.mix).key, note = (notes[height] ??= pluck(RATE, height));
      for (let i = 0; i <= echoes; i++) sound(note, start(n + i * 3), gain * 0.42 ** i);
    },
    /** Plays a letter's own note. */
    call(char) {
      if (!audio) return;
      const n = self.next();
      self.pluck(tune(char), n);
      self.called[char] = n * SIXTEENTH;
    },
    /**
     * Slides a low-pass filter over everything. `cut` runs from the lowest note to the highest, `bite` is its peak; both 0
     * to 1. `low` slides a second one up from below, which takes away the low notes. 1, 0 and 0 let all of it through.
     */
    filter(cut, bite, low = 0) {
      if (!audio) return;
      const now = audio.currentTime, open = cut >= 1;
      gate.frequency.setTargetAtTime(open ? RATE / 2 : 60 * 250 ** cut, now, 0.03);
      gate.Q.setTargetAtTime(open ? 0 : 12 * bite, now, 0.03);
      floor.frequency.setTargetAtTime(low ? 40 * 45 ** low : 10, now, 0.03);
      floor.Q.setTargetAtTime(low ? 12 * bite : 0, now, 0.03);
      level.gain.setTargetAtTime(10 ** (0.25 * low - 0.54 * bite), now, 0.03); // the low notes are the loud ones
    },
  };
  return self;
}

/** How loud each quarter of a sixteenth is, 0 to 1. */
function loudness([left, right]) {
  const size = Math.floor(left.length / GRAINS);
  return Array.from({ length: GRAINS }, (_, k) => {
    let sum = 0;
    for (let i = k * size; i < (k + 1) * size; i++) sum += left[i] ** 2 + right[i] ** 2;
    return Math.min(1, Math.sqrt(sum / size / 2) * 2);
  });
}

import { tune } from "./score.js";
import { track } from "./track.js";
import { pluck } from "./voices.js";

const RATE = 48000; // a sixteenth is then a whole number of samples

/** Streams the band into the speakers. `rounds` is the score, as track() takes it. */
export function player(rounds) {
  let audio, band, gate, level, origin = 0, queued = 0;
  const notes = {};
  const tuneUp = () => (band ??= track(RATE, rounds));
  setTimeout(tuneUp, 50); // after the first frame, so the page shows at once

  function open() {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // sounds even with the iPhone's mute switch on
    audio = new AudioContext({ sampleRate: RATE });
    gate = new BiquadFilterNode(audio, { type: "lowpass", frequency: RATE / 2, Q: 0 });
    level = new GainNode(audio);
    gate.connect(level).connect(audio.destination);
  }

  function sound([left, right], at, gain = 1) {
    const buffer = audio.createBuffer(2, left.length, RATE);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const source = new AudioBufferSourceNode(audio, { buffer });
    source.connect(new GainNode(audio, { gain })).connect(gate);
    source.start(at);
  }

  /** Keeps a little music ready: enough for one slow frame, or for the sleepy timers of a hidden tab. */
  function feed() {
    if (!self.playing) return;
    if (origin + queued / 8 < audio.currentTime) origin = Math.ceil((audio.currentTime + 0.1) * RATE) / RATE - queued / 8;
    while (origin + queued / 8 < audio.currentTime + (document.hidden ? 2.5 : 0.35)) sound(tuneUp()(self.mix), origin + queued++ / 8);
  }
  setInterval(feed, 60);
  document.addEventListener("visibilitychange", feed);

  const self = {
    mix: "acid",
    playing: false,
    /** When each letter was last called by hand, in seconds of music. */
    called: {},
    /** Seconds of music heard so far. */
    now: () => (audio ? Math.max(0, audio.currentTime - origin - (audio.outputLatency || 0)) : 0),
    play(on, mix = self.mix) {
      Object.assign(self, { playing: on, mix });
      if (!audio) open();
      if (on) audio.resume().then(feed);
      else audio.suspend();
    },
    /** Plays a letter's own note on the next sixteenth, with three echoes. */
    call(char) {
      const at = Math.ceil((audio.currentTime - origin) * 8) / 8;
      const note = (notes[char] ??= pluck(RATE, tune(char)));
      for (let i = 0; i < 4; i++) sound(note, origin + at + i * 0.375, 0.28 * 0.42 ** i);
      self.called[char] = at;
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

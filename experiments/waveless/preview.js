// The passages one word at a time, raised out of the lines. While music plays the drums turn the pages.
import { lines } from "../../src/lines.js";
import { depth } from "./relief.js";
import { passages } from "./text.js";

const DEEP = 14; // pixels from the outline at which a letter is as deep as it gets

const field = `
uniform sampler2D uWord;
uniform float uTide, uKick;
vec2 field(vec2 p) {
  vec2 size = uRes / min(uRes.x, uRes.y);
  float deep = 2.0 * texture(uWord, 0.5 * p / size * vec2(1, -1) + 0.5).r - 1.0;
  float sea = 0.06 * sin(2.6 * p.y + uTide) + 0.03 * sin(4.8 * p.y - 1.4 * p.x - 1.7 * uTide);
  return vec2(sea - 0.17 * (1.5 + uKick) * max(deep, 0.0), deep > 0.0 ? 1.3 : 0.0);
}`;

/** Fills a hidden canvas with rows of heavy letters. `width` is a font-stretch, `most` how far the letters may be pulled wider. */
function press(rows, w, h, { width, room, most, gap = 0 }) {
  const page = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const context = page.getContext("2d", { willReadFrequently: true }), cell = page.height / rows.length, tall = cell - gap;
  const long = Math.max(...rows.map((row) => row.length));
  Object.assign(context, { fillStyle: "#fff", textAlign: "center", font: `800 ${width} ${tall / 0.69}px Archivo, Arial, sans-serif` });
  rows.forEach((row, i) => {
    const pull = Math.min(most, (page.width * room * (row.length / long)) / context.measureText(row).width);
    context.setTransform(pull, 0, 0, 1, page.width / 2, cell * i + (cell + tall) / 2);
    context.fillText(row, 0, 0);
  });
  const { data } = context.getImageData(0, 0, page.width, page.height);
  return { width: page.width, height: page.height, cover: Float32Array.from({ length: data.length / 4 }, (_, i) => data[4 * i + 3] / 255) };
}

/** A word as a figure for the notes, over as many lines as it needs to be read. */
export function word(letters, { width, height, columns, bands, band }) {
  const least = Math.max(3, Math.floor(columns / 22));
  const rows = Math.min(Math.ceil(letters.length / least), Math.floor(bands / 5)), many = Math.ceil(letters.length / rows);
  const text = Array.from({ length: rows }, (_, r) => letters.slice(r * many, (r + 1) * many));
  const half = press(text, width / 2, (height - 2 * band) / 2, { width: "semi-condensed", room: 0.94, most: 1.6, gap: rows > 1 ? band / 2 : 0 });
  return (px, py) => {
    const x = Math.floor(px / 2), y = Math.floor((py - band) / 2);
    return x < half.width && y >= 0 && y < half.height && half.cover[y * half.width + x] > 0.5 ? 0 : -1;
  };
}

export function preview(canvas) {
  const view = lines(canvas, field);
  let k = Math.floor(Math.random() * passages.length), i = 0, wait = 0, tide = 0, words = read(), pressed = "", picture;
  function read() { return passages[k].text.toUpperCase().replace(/[^A-Z ]/g, "").split(" "); }

  return {
    draw({ dt, heard, open }) {
      wait += dt;
      tide += dt * (0.5 + 3 * heard.loud);
      if (heard.playing ? (heard.struck.kick || heard.struck.clap) && wait > 0.3 : wait > 1.6) {
        wait = 0;
        if (++i === words.length) [i, k] = [0, (k + 1) % passages.length], words = read();
      }
      const { clientWidth: w, clientHeight: h } = canvas, key = `${words[i]} ${w} ${h}`;
      if (key !== pressed) {
        const { cover, ...size } = press([words[i]], w, h, { width: "extra-condensed", room: 0.9, most: 1.7, gap: 0.2 * h });
        picture = { ...size, data: Uint8Array.from(depth(cover, size.width), (d) => 255 * Math.min(1, Math.max(0, 0.5 + d / (2 * DEEP)))) };
        pressed = key;
      }
      view?.draw({ uWord: picture, uTide: tide, uKick: heard.kick }, open, dt);
    },
    say: () => passages[k].source,
    shown: () => words[i],
    /** The figure for the notes: the word itself. */
    shape: (grid) => word(words[i], grid),
  };
}

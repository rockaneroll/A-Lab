// The passages one word at a time, a bar for each. The drums run down its lines as they do on the page, and its letters stand when they are sung.
import { lines } from "../../src/lines.js";
import { calm } from "../../src/loop.js";
import { field } from "./field.js";
import { stamps } from "./relief.js";
import { ROUND, SIXTEENTH } from "./score.js";
import { clear, lay } from "./sheet.js";
import { passages } from "./text.js";
import { POINTS, reach, standing, waves } from "./waves.js";

const face = (width, size) => `800 ${width} ${size}px Archivo, Arial, sans-serif`;
const FLAT = new Float32Array(POINTS);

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
  const view = lines(canvas, field), sheet = document.createElement("canvas"), context = sheet.getContext("2d", { alpha: false });
  let k = Math.floor(Math.random() * passages.length), i = 0, wait = 0, bar = -1, words = read(), cut = "", stamp;
  function read() { return passages[k].text.toUpperCase().replace(/[^A-Z ]/g, "").split(" "); }
  function turn() { if (++i === words.length) [i, k] = [0, (k + 1) % passages.length], words = read(); }

  return {
    draw({ dt, heard, mix, open }) {
      const moves = heard.playing && !calm(), now = heard.step >> 4;
      wait = moves ? 0 : wait + dt;
      if (moves ? now !== bar : wait > 1.6) { wait = 0; turn(); }
      bar = now;

      const { clientWidth: w, clientHeight: h } = canvas, letters = [...words[i]], tall = Math.round(0.8 * h), cell = Math.min((0.92 * w) / letters.length, 0.46 * tall);
      if (!w || !h) return;
      if (`${w} ${h} ${cell}` !== cut) [cut, stamp, sheet.width, sheet.height] = [`${w} ${h} ${cell}`, stamps(cell, face), w, h];
      const t = (heard.beat * SIXTEENTH) % ROUND, stands = moves ? standing(t, mix) : () => 0;
      clear(context);
      letters.forEach((char, n) => lay(context, stamp, { char, x: w / 2 + (n - (letters.length - 1) / 2) * cell, y: h / 2, cell, tall, stands: stands(char) }));
      view?.draw({ uSheet: sheet, uWave: moves ? waves(t, mix) : FLAT, uCell: (2 * cell) / Math.min(w, h), uFar: reach(mix) }, open, dt);
    },
    say: () => passages[k].source,
    shown: () => words[i],
    /** The figure for the notes: the word itself. */
    shape: (grid) => word(words[i], grid),
  };
}

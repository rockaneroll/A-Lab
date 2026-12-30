// The home page: a letter written in notes, the band that reads it, and a window on every piece.
import { player } from "../../experiments/waveless/player.js";
import { round } from "../../experiments/waveless/score.js";
import { door } from "../door.js";
import { calm, loop } from "../loop.js";
import { experiments, site } from "../site.js";
import { ear } from "./ear.js";
import { cells, letter, span } from "./figures.js";
import { grow } from "./gene.js";
import { ink } from "./ink.js";
import { score } from "./score.js";

const $ = (selector) => document.querySelector(selector);
const sheet = $("#sheet"), listen = $("#listen");
$("#source").href = site.source;

const windows = await Promise.all(experiments.map(async ({ slug, title, line }, i) => {
  const item = document.createElement("li");
  item.innerHTML = `<a><span class="number">${i + 1}</span><h2>${title}</h2><p class="line">${line}</p><span class="live"></span><div class="window"><canvas aria-hidden="true"></canvas></div></a>`;
  item.firstChild.href = `experiments/${slug}/index.html`;
  $("#specimens").append(item);
  const { preview } = await import(`../../experiments/${slug}/preview.js`), canvas = item.querySelector("canvas");
  return { item, canvas, live: item.querySelector(".live"), ...preview(canvas) };
}));
await document.fonts.load("800 40px Archivo").catch(() => {}); // the words are cut out of it

const rounds = [], music = player((n) => (rounds[n] ??= round(20, n))), hear = ear(music);
const draw = ink(sheet.querySelector("canvas"));
let gene, notes, ruled, spelled;

/** A new sheet: another cut of the letter, another melody and another band. */
function fresh(seed = Math.floor(Math.random() * 65536)) {
  gene = grow(seed);
  notes = score(gene);
  ruled = spelled = "";
  $("#number").textContent = gene.name;
  if (!quiet) play();
}

// The music is on from the start. A browser that wants a press first gets its music with the first press,
// touch or key, wherever it lands. Once someone has said stop, nothing starts it but them.
let quiet = false;
function play() {
  quiet = false;
  if (!document.hidden) music.play(true, gene.mix);
}
function stop() {
  quiet = true;
  music.play(false);
}
const toggle = () => (music.playing ? stop() : play());
for (const kind of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(kind, (event) => {
  if (!quiet && !music.playing && event.key !== " " && !event.target.closest?.("#listen, a")) play();
}, true);
document.addEventListener("visibilitychange", () => { if (document.hidden) music.play(false); else if (!quiet) play(); });

listen.addEventListener("click", toggle);
$("#again").addEventListener("click", () => fresh());
addEventListener("keydown", (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === " " && !event.target.closest("button, a")) event.preventDefault(), toggle();
  else if (event.key === "n") fresh();
});

/** Rules as many staves as fit, and columns enough for the letter. */
function rule() {
  const { clientWidth: width, clientHeight: height } = sheet, style = getComputedStyle(sheet), key = `${width} ${height}`;
  if (!width || !height || key === ruled) return;
  const [staff, count] = ["--staff", "--count"].map((name) => parseFloat(style.getPropertyValue(name)));
  const bands = count * Math.max(count > 1 ? 3 : 10, Math.round(height / (count * staff))), band = height / bands;
  const fit = (spaces) => 4 * Math.floor(width / ((band / 8) * spaces) / 4);
  const columns = Math.max(fit(1.68), Math.min(fit(1.25), span(bands - 2, gene) + 4));
  notes.rule({ width, height, columns, bands, column: width / columns, band });
  [ruled, spelled] = [key, ""];
}

/** Lets the notes spell the piece that is asked for, or else the letter. Leaving the page, they are wiped. */
function spell(asked) {
  const gone = document.body.classList.contains("leaving"), piece = windows[asked];
  const key = gone ? "gone" : piece?.shape ? `${asked} ${piece.shown?.() ?? ""}` : "letter";
  if (key === spelled) return;
  const figure = gone ? () => -1 : key === "letter" ? letter(notes.grid, gene) : cells(notes.grid, piece.shape(notes.grid));
  notes.spell(figure, calm() ? 0 : !spelled ? 1.1 : spelled[0] === key[0] ? 0.12 : 0.36);
  spelled = key;
}

let pointed = null; // the piece under the hand
windows.forEach(({ item }, i) => {
  const link = item.firstChild;
  link.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") pointed = i; });
  link.addEventListener("focus", () => { if (link.matches(":focus-visible")) pointed = i; });
  for (const off of ["pointerleave", "blur"]) link.addEventListener(off, () => { if (pointed === i) pointed = null; });
});

/** A hand on the letter plays what is under it, in time with the band. */
function touch(event, press) {
  const { left, top } = sheet.getBoundingClientRect(), note = calm() ? null : notes.touch(event.clientX - left, event.clientY - top, press);
  if (note !== null && (press || music.playing)) music.pluck(note);
}
sheet.addEventListener("pointerdown", (event) => { if (!music.playing) play(); touch(event, true); });
sheet.addEventListener("pointermove", (event) => touch(event, false));

/** Reads the page aloud: each sixteenth is handed over just before it is due. */
let read = -1;
function sing() {
  if (!music.playing) return;
  const n = music.next(), note = n > read && !calm() ? notes.read(n) : null;
  read = n;
  if (note !== null) music.pluck(note, n, 0.07, 1);
}

fresh();
let told = 0;
loop((dt, time) => {
  const heard = hear(), still = calm(), open = door(dt), playing = music.playing;
  if (listen.classList.toggle("on", playing) !== (listen.textContent === "Stop")) listen.textContent = playing ? "Stop" : "Listen";
  sing();
  rule();
  // While the band plays, every eighth bar is given to one of the pieces.
  const bar = heard.step >> 4, asked = pointed ?? (playing && bar % 8 === 7 ? (bar >> 3) % windows.length : null);
  if (notes.grid) {
    spell(asked);
    notes.update(dt, heard, still);
    draw?.(notes.list);
  }
  for (const [i, { item, canvas, draw }] of windows.entries()) {
    const { top, bottom } = canvas.getBoundingClientRect();
    item.classList.toggle("lit", i === asked);
    if (bottom > 0 && top < innerHeight) draw({ dt: still ? 0 : dt, time: still ? 0 : time, heard, open });
  }
  if (time - told > 0.15) {
    told = time;
    for (const { live, say } of windows) if (say && live.textContent !== say()) live.textContent = say();
  }
});

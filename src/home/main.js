// The home page: a letter written in notes, the band that reads it, and a window on every piece. The page for
// addresses that lead nowhere is the same page, with a word in place of the letter.
import { player } from "../../experiments/waveless/player.js";
import { word } from "../../experiments/waveless/preview.js";
import { door } from "../door.js";
import { listen } from "../listen.js";
import { calm, loop } from "../loop.js";
import { experiments, site } from "../site.js";
import { ear } from "./ear.js";
import { cells, letter, span } from "./figures.js";
import { grow } from "./gene.js";
import { ink } from "./ink.js";
import { score } from "./score.js";

const $ = (selector) => document.querySelector(selector);
const sheet = $("#sheet");
if ($("#source")) $("#source").href = site.source;

const windows = await Promise.all(experiments.map(async ({ slug, title, line }, i) => {
  const item = document.createElement("li");
  item.innerHTML = `<a><span class="number">${i + 1}</span><h2>${title}</h2><p class="line">${line}</p><span class="live" aria-hidden="true"></span><div class="window"><canvas aria-hidden="true"></canvas></div></a>`;
  item.firstChild.href = `experiments/${slug}/index.html`;
  $("#specimens").append(item);
  const { preview } = await import(`../../experiments/${slug}/preview.js`), canvas = item.querySelector("canvas");
  return { item, canvas, live: item.querySelector(".live"), ...preview(canvas) };
}));
await document.fonts.load("800 40px Archivo").catch(() => {}); // the words are cut out of it

const some = () => grow(Math.floor(Math.random() * 65536));
const music = player(some().mix), hear = ear(music), { play, begin, show } = listen(music);
const draw = ink(sheet.querySelector("canvas"));
let gene, notes, ruled, spelled;

/** Puts a sheet on the desk: a cut of the letter, and a melody. */
function lay(sheet) {
  gene = sheet;
  notes = score(gene);
  ruled = spelled = "";
}
/** Another sheet, and with it another band. */
function fresh() {
  lay(some());
  music.quiet ? music.play(false, gene.mix) : play(gene.mix);
}
$("#again").addEventListener("click", fresh);
addEventListener("keydown", (event) => {
  if (event.key === "n" && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) fresh();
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

/** What the notes spell by themselves: the letter, or the word that the page has instead. */
const own = () => (sheet.dataset.word ? cells(notes.grid, word(sheet.dataset.word, notes.grid)) : letter(notes.grid, gene));

/** Lets the notes spell the piece that is asked for, or else the letter. Leaving the page, they are wiped. */
function spell(asked) {
  const gone = document.body.classList.contains("leaving"), piece = windows[asked];
  const key = gone ? "gone" : piece?.shape ? `${asked} ${piece.shown?.() ?? ""}` : "letter";
  if (key === spelled) return;
  const figure = gone ? () => -1 : key === "letter" ? own() : cells(notes.grid, piece.shape(notes.grid));
  notes.spell(figure, calm() ? 0 : !spelled ? 1.1 : spelled[0] === key[0] ? 0.12 : 0.36);
  spelled = key;
}

const mouse = matchMedia("(hover: hover)");
/** The piece under the hand, or the one the keyboard has reached. */
const pointed = () => windows.findIndex(({ item: { firstChild: link } }) => link.matches(mouse.matches ? ":hover, :focus-visible" : ":focus-visible"));

/** A hand pressed on the letter plays what is under it, in time with the band. Passing over it only lights it. */
function touch(event, press) {
  const { left, top } = sheet.getBoundingClientRect(), note = calm() ? null : notes.touch(event.clientX - left, event.clientY - top, press);
  if (note !== null && event.buttons) music.pluck(note);
}
sheet.addEventListener("pointerdown", (event) => { if (!music.playing) play(); touch(event, true); });
sheet.addEventListener("pointermove", (event) => touch(event, false));

// The first sheet is the one the music belongs to. A band without a number belongs to none, and plays on over any.
const number = parseInt(music.mix.split(" ")[1], 16);
lay(Number.isNaN(number) ? some() : grow(number));
begin();
let told = 0, named;
loop((dt, time) => {
  const heard = hear(), still = calm(), open = door(dt), playing = music.playing;
  show();
  $("#listen").classList.toggle("on", playing);
  if (named !== music.mix) $("#number").textContent = (named = music.mix)[0].toUpperCase() + named.slice(1);
  rule();
  // While the band plays, every eighth bar is given to one of the pieces.
  const bar = heard.step >> 4, hand = pointed(), asked = hand < 0 && playing && bar % 8 === 7 ? (bar >> 3) % windows.length : hand;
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

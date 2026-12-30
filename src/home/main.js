// The home page: a letter written in notes, the band that reads it, and a window on every piece. The page for
// addresses that lead nowhere is the same page, with a word in place of the letter.
import { player } from "../../experiments/waveless/player.js";
import { word } from "../../experiments/waveless/preview.js";
import { hinge } from "../door.js";
import { listen } from "../listen.js";
import { calm, loop } from "../loop.js";
import { experiments } from "../site.js";
import { framed, shown } from "../walk.js";
import { ear } from "./ear.js";
import { cells, letter, span } from "./figures.js";
import { grow } from "./gene.js";
import { ink } from "./ink.js";
import { items } from "./list.js";
import { score } from "./score.js";

const $ = (selector) => document.querySelector(selector);
const sheet = $("#sheet");
const PATIENCE = 2.5; // seconds the staves stay empty for whoever is about to press, then the letter comes without a sound

const windows = await Promise.all(items.map(async (item, i) => {
  const canvas = item.querySelector("canvas"), window = { item, canvas, live: item.querySelector(".live"), door: hinge() };
  // A piece whose drawing does not arrive keeps its straight lines, its name and its page.
  const { preview } = await import(`../../experiments/${experiments[i].slug}/preview.js`).catch(() => ({}));
  return { ...window, ...preview?.(canvas) };
}));
await document.fonts.load("800 40px Archivo").catch(() => {}); // the words are cut out of it

const some = () => grow(Math.floor(Math.random() * 65536));
const music = player(some().mix), hear = ear(music), { play, begin, show } = listen(music);
const draw = ink(sheet.querySelector("canvas"));
let gene, notes, ruled, spelled; // `spelled` is empty while nothing stands on the staves
let sounded = false, patience = framed || music.quiet ? 0 : PATIENCE;

/** Puts a sheet on the desk: a cut of the letter, and a melody. */
function lay(sheet) {
  gene = sheet;
  notes = score(gene);
  ruled = spelled = "";
}
/** Another sheet, and with it another band. */
function fresh() {
  lay(some());
  patience = 0;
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
  sheet.dataset.bands = bands;
  ruled = key;
  if (spelled) spelled = "anew";
}

/** What the notes spell by themselves: the letter, or the word that the page has instead. */
const own = () => (sheet.dataset.word ? cells(notes.grid, word(sheet.dataset.word, notes.grid)) : letter(notes.grid, gene));

/**
 * Lets the notes spell the piece that is asked for, or else the letter. Whoever comes finds empty staves, and the notes
 * fall onto them with the first sound. Where they stand already, they leap up for it. Leaving the page, they fall off.
 */
function spell(asked, heard, dt) {
  const still = calm(), piece = windows[asked];
  if (document.body.classList.contains("leaving") || !shown()) {
    if (spelled) still ? notes.spell(() => -1, 0) : notes.shed();
    spelled = "";
    patience = 0;
    sounded = false;
    return;
  }
  patience -= dt;
  const first = heard.playing && !sounded, key = piece?.shape ? `${asked} ${piece.shown?.() ?? ""}` : "letter";
  if (!heard.playing) sounded = false;
  if (key === spelled && !first) return;
  if (!spelled && !first && !still && patience > 0) return;
  const figure = key === "letter" ? own() : cells(notes.grid, piece.shape(notes.grid));
  if (still || spelled === "anew") notes.spell(figure, 0);
  else if (first || !spelled) notes.drop(figure, heard);
  else notes.spell(figure, spelled[0] === key[0] ? 0.12 : 0.36);
  spelled = key;
  sounded = heard.playing;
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
if (!framed) notes.bare();
begin();
let told = 0, named;
loop((dt, time) => {
  const heard = hear(), still = calm(), playing = music.playing;
  show();
  $("#listen").classList.toggle("on", playing);
  if (named !== music.mix) $("#number").textContent = (named = music.mix)[0].toUpperCase() + named.slice(1);
  rule();
  // While the band plays, every eighth bar is given to one of the pieces.
  const bar = heard.step >> 4, hand = pointed(), asked = hand < 0 && playing && bar % 8 === 7 ? (bar >> 3) % windows.length : hand;
  if (notes.grid) {
    spell(asked, heard, dt);
    notes.update(dt, heard, still);
    draw?.(notes.list);
  }
  const paper = sheet.getBoundingClientRect();
  for (const [i, { item, canvas, door, draw }] of windows.entries()) {
    const { top, bottom, right } = canvas.getBoundingClientRect();
    // A piece opens once the staves are written, those beside it where it has any.
    const open = door(dt, !spelled || (right <= paper.left && notes.waits(((top + bottom) / 2 - paper.top) / paper.height)));
    item.classList.toggle("lit", i === asked);
    if (bottom > 0 && top < innerHeight) draw?.({ dt: still ? 0 : dt, time: still ? 0 : time, heard, open });
  }
  if (time - told > 0.15) {
    told = time;
    for (const { live, say } of windows) if (say && live.textContent !== say()) live.textContent = say();
  }
});

// The home page: a letter written in notes, the band that reads it, and a window on every piece. The page for
// addresses that lead nowhere is the same page, with a word in place of the letter.
import { player } from "../../experiments/waveless/player.js";
import { word } from "../../experiments/waveless/preview.js";
import { hinge } from "../door.js";
import { listen } from "../listen.js";
import { calm, loop } from "../loop.js";
import { experiments } from "../site.js";
import { framed, mark, marked, shown } from "../walk.js";
import { ear } from "./ear.js";
import { cells, letter, span } from "./figures.js";
import { grow, reading, title } from "./gene.js";
import { address, asked } from "./hand.js";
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
const lettered = !sheet.dataset.word; // whether it is a letter that stands here, which can be written on and has an address
const wish = lettered && asked(marked()), music = player((wish ? grow(wish.seed) : some()).mix);
/** The sheet to begin with: the one the address asks for, or the one the band is playing from, or else one of that band's. */
function first() {
  const [band, number] = music.mix.split(" ");
  if (wish) return grow(wish.seed);
  if (number) return grow(parseInt(number, 16));
  let gene = some();
  while (!gene.mix.startsWith(band)) gene = some();
  return gene;
}
const hear = ear(music), { play, begin, show } = listen(music);
const draw = ink(sheet.querySelector("canvas"));
let gene, notes, ruled, spelled; // `spelled` is empty while nothing stands on the staves
let sounded = false, patience = framed || music.quiet ? 0 : PATIENCE;

/** Puts a sheet on the desk: a cut of the letter, a melody, and what has been written on it before. */
function lay(sheet, hand = []) {
  gene = sheet;
  notes = score(gene, Math.random, hand);
  ruled = spelled = "";
  const { key, pace } = reading(gene.mix);
  $("#name").textContent = title(gene.mix);
  $("#pace").textContent = `${key}, ${pace} bpm`;
  tell();
}
/** Says over the second bar what there is to do, and what has been done. */
function tell() {
  const many = notes.hand.length;
  if ($("#hand")) $("#hand").textContent = !many ? "Draw on the A to rewrite it." : many === 1 ? "One group by you. Press it to undo." : `${many} groups by you. Press one to undo.`;
}
/** Lays a sheet, and lets its band play. */
function change(sheet, hand) {
  lay(sheet, hand);
  patience = 0;
  music.quiet ? music.play(false, gene.mix) : play(gene.mix);
}
/** Another sheet, and with it another band. The last one waits behind Back. */
function fresh() {
  if (lettered) mark(address(gene, notes.hand));
  change(some());
  if (lettered) mark(address(gene), true);
}
$("#again").addEventListener("click", fresh);
addEventListener("keydown", (event) => {
  if (event.key === "n" && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey && !document.querySelector("dialog[open]")) fresh();
});
// Back, Forward, or an address typed by hand.
addEventListener("hashchange", () => {
  const next = lettered && asked(marked());
  if (next && address(gene, notes.hand) !== marked()) change(grow(next.seed), next.hand);
});

/** The wall is fetched as soon as a hand is near its button. */
const wall = () => import("./wall.js"), take = $("#take");
for (const kind of ["pointerenter", "focus"]) take?.addEventListener(kind, wall, { once: true });
take?.addEventListener("click", async () => (await wall()).take({ gene, hand: notes.hand, bands: notes.grid.bands, column: notes.grid.column }));

/** Rules as many staves as fit, and columns enough for the letter. */
function rule() {
  const { clientWidth: width, clientHeight: height } = sheet, style = getComputedStyle(sheet), key = `${width} ${height}`;
  if (!width || !height || key === ruled) return;
  const [staff, count, head] = ["--staff", "--count", "--head"].map((name) => parseFloat(style.getPropertyValue(name)));
  const bands = count * Math.max(count > 1 ? 3 : 10, Math.round(height / (count * staff))), band = height / bands;
  const fit = (spaces) => 4 * Math.floor(width / ((band / 8) * spaces) / 4);
  const columns = Math.max(fit(1.68), Math.min(fit(1.25), span(bands - 2, gene) + 4));
  notes.rule({ width, height, columns, bands, column: width / columns, band, head });
  sheet.dataset.bands = bands;
  sheet.parentElement.style.setProperty("--band", `${band}px`);
  ruled = key;
  if (spelled) spelled = "anew";
}

/** What the notes spell by themselves: the letter, or the word that the page has instead. */
const itself = () => (sheet.dataset.word ? cells(notes.grid, word(sheet.dataset.word, notes.grid)) : letter(notes.grid, gene));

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
  const figure = key === "letter" ? itself() : cells(notes.grid, piece.shape(notes.grid));
  const own = lettered && key === "letter";
  if (still || spelled === "anew") notes.spell(figure, 0, own);
  else if (first || !spelled) notes.drop(figure, heard, own);
  else notes.spell(figure, spelled[0] === key[0] ? 0.12 : 0.36, own);
  spelled = key;
  sounded = heard.playing;
}

const mouse = matchMedia("(hover: hover)");
/** The piece under the hand, or the one the keyboard has reached. */
const pointed = () => windows.findIndex(({ item: { firstChild: link } }) => link.matches(mouse.matches ? ":hover, :focus-visible" : ":focus-visible"));

/** A hand pressed on the letter plays what is under it, in time with the band, and leaves it written another way. Passing over it only lights it. */
function touch(event, how) {
  const { left, top } = sheet.getBoundingClientRect(), before = notes.hand, note = notes.touch(event.clientX - left, event.clientY - top, how, calm());
  if (note !== null && how) music.pluck(note);
  if (notes.hand !== before) tell();
}
/** What has been written is part of the address: Reload finds it again, and so does whoever is sent it. */
const keep = () => { if (lettered && address(gene, notes.hand) !== marked() && (notes.hand.length || marked())) mark(address(gene, notes.hand)); };
/** Where a finger has come down. It writes once it moves across or lifts, for until then it may be about to scroll the page. */
let finger = null;
function put() {
  if (finger) touch(finger, "down");
  finger = null;
}
sheet.addEventListener("pointerdown", (event) => {
  if (!music.playing) play();
  finger = event;
  if (event.pointerType !== "touch") put();
});
sheet.addEventListener("pointermove", (event) => { put(); touch(event, event.buttons ? "on" : ""); });
sheet.addEventListener("pointerup", () => { put(); keep(); });
addEventListener("pageshow", keep); // a link home has no "#" to it
for (const kind of ["pointercancel", "pointerleave"]) sheet.addEventListener(kind, () => { finger = null; keep(); });

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** Enter and Space come here, and so does whoever has a page read to them and presses the sheet. */
function press(on) {
  const note = notes.press(on);
  if (note === null) return;
  if (!music.playing) play();
  music.pluck(note);
  tell();
  keep();
}
/** The keyboard goes from group to group, and says where it has come to. */
function go(along, down, writes) {
  const at = notes.step(along, down);
  if (!at) return;
  if (writes) press(true);
  const { staff, staves, group, groups, way } = writes ? notes.step(0, 0) : at;
  $("#place").textContent = `Staff ${staff} of ${staves}, group ${group} of ${groups}, ${way ? `written as ${way}` : "as it was"}`;
}
if (lettered) {
  sheet.addEventListener("keydown", (event) => {
    if (event.key in arrows) go(...arrows[event.key], event.shiftKey);
    else if (event.key !== "Enter" || !event.repeat) return;
    event.preventDefault();
  });
  sheet.addEventListener("focus", () => { if (sheet.matches(":focus-visible")) go(0, 0); });
  sheet.addEventListener("click", ({ detail }) => { if (!detail) { if (!notes.reached) go(0, 0); press(); go(0, 0); } });
  sheet.addEventListener("blur", () => notes.leave());
}

lay(first(), wish ? wish.hand : []);
if (!framed) notes.bare();
begin();
let told = 0;
loop((dt, time) => {
  const heard = hear(), mix = music.heard(), still = calm(), playing = music.playing;
  show();
  $("#listen").classList.toggle("on", playing);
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
    if (bottom > 0 && top < innerHeight) draw?.({ dt: still ? 0 : dt, time: still ? 0 : time, heard, mix, open });
  }
  if (time - told > 0.15) {
    told = time;
    for (const { live, say } of windows) if (say && live.textContent !== say()) live.textContent = say();
  }
});

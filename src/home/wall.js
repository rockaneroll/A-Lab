// Takes a sheet off the desk and hangs it on a wall: the letter on the page shrinks into its poster, and what was behind
// it turns out to be pale. From here it goes home as a picture, or as a link that brings back the sheet and all that a
// hand has written on it.
import { page } from "../lines.js";
import { calm } from "../loop.js";
import { site } from "../site.js";
import { reading, title } from "./gene.js";
import { address } from "./hand.js";
import { RATIO, print, stand } from "./print.js";

const LONG = 700, SAVED = 2480; // milliseconds to the wall, and pixels across the saved picture: A4 at 300 to the inch
const $ = (selector) => wall.querySelector(selector);
const wall = document.querySelector("#wall"), poster = wall.querySelector("canvas"), sheet = document.querySelector("#sheet");
let shown = null, moving = [], leaving = false;

/** What stands over the four bars of the poster. */
function notes({ gene, hand }) {
  const { key, pace } = reading(gene.mix), day = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return [["A-Lab", "A score to play"], [`Sheet ${gene.seed.toLocaleString("en")}`, "of 65,536"], [key, `${pace} beats a minute`], [day, hand.length ? `${hand.length} ${hand.length > 1 ? "groups" : "group"} by hand` : "As it was found"]];
}
const link = () => new URL(`index.html${address(shown.gene, shown.hand)}`, document.baseURI).href.replace("index.html", "");
const draw = (canvas, wide) => print(canvas, wide, { ...shown, notes: notes(shown), address: site.address.replace("https://", "") + address(shown.gene) }, page());

/** Paints the poster as large as it hangs. */
function hang() {
  if (wall.open) draw(poster, Math.round(poster.clientWidth * Math.min(devicePixelRatio || 1, 2)));
}
addEventListener("resize", hang);

/** The way between the desk and the wall: where the letter of the poster covers the letter of the page, and where it hangs. */
function move(back) {
  for (const motion of moving) motion.cancel();
  if (calm()) return Promise.resolve();
  const from = sheet.getBoundingClientRect(), to = poster.getBoundingClientRect(), { gene, bands, column } = shown, at = stand(gene, bands);
  const scale = column / (at.column * to.width), left = from.left + from.width / 2 - at.middle * to.width * scale, top = from.top + ((bands - 1) / bands) * from.height - at.foot * to.width * scale;
  const how = { duration: LONG, easing: "cubic-bezier(0.7, 0, 0.2, 1)", direction: back ? "reverse" : "normal", fill: "both" };
  const behind = Math.max(0, left), under = Math.max(0, innerHeight - (top + to.width * RATIO * scale));
  moving = [
    poster.animate([{ transform: `translate(${left - to.left}px, ${top - to.top}px) scale(${scale})` }, { transform: "none" }], how),
    wall.animate([{ clipPath: `inset(${Math.max(0, top)}px 0 ${under}px ${behind}px)` }, { clipPath: "inset(0)" }], how),
    $("div").animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], how),
  ];
  wall.classList.add("moving");
  return Promise.all(moving.map((motion) => motion.finished)).then(() => wall.classList.remove("moving"), () => {});
}

/** Says for a while on a button what has come of it. */
function answer(button, word) {
  const name = (button.dataset.name ??= button.textContent);
  button.textContent = word;
  clearTimeout(button.timer);
  button.timer = setTimeout(() => { button.textContent = name; }, 2400);
}

async function save({ currentTarget: button }) {
  const canvas = document.createElement("canvas"), name = `A-Lab ${title(shown.gene.mix)}.png`;
  draw(canvas, SAVED);
  const blob = await new Promise((done) => canvas.toBlob(done, "image/png"));
  if (!blob) return answer(button, "No room for it");
  const file = new File([blob], name, { type: blob.type });
  // On a phone a picture goes where its owner sends it. Elsewhere it is a file.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  answer(button, "Saved");
}
async function copy({ currentTarget: button }) {
  try {
    await navigator.clipboard.writeText(link());
    answer(button, "Copied");
  } catch { answer(button, "It is in the address bar"); }
}

/** Hangs a sheet: { gene, hand, bands, column }, the last two as the page has them. */
export async function take(next) {
  shown = next;
  const { key, pace } = reading(next.gene.mix), many = next.hand.length;
  $("#what").textContent = `${title(next.gene.mix)}, in ${key} at ${pace} beats a minute. The number decides the letter, the band and its tune. ${many ? `${many === 1 ? "One group is" : `${many} groups are`} in your hand, and the link keeps ${many === 1 ? "it" : "them"} there.` : "Write on it, and the link keeps what you wrote."}`;
  wall.showModal();
  hang();
  await move();
}
async function leave() {
  if (!wall.open || leaving) return;
  leaving = true;
  await move(true);
  leaving = false;
  wall.close();
  for (const motion of moving) motion.cancel();
}
wall.addEventListener("cancel", (event) => { event.preventDefault(); leave(); });
wall.addEventListener("click", ({ target }) => { if (target === wall) leave(); });
$("#save").addEventListener("click", save);
$("#copy").addEventListener("click", copy);
$("#back").addEventListener("click", leave);

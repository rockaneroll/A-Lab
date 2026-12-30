// What every piece says of the others: the list at the top, the lab and then all pieces with their numbers, and the way on
// at the foot of the page. The open one is marked, and its number heads the rows.
import { calm } from "./loop.js";
import { experiments } from "./site.js";

const open = document.querySelector("h1").textContent, at = experiments.findIndex(({ title }) => title === open);
const names = document.querySelector("#names"), notes = document.querySelector("#notes"), list = document.createElement("ol");
const element = (tag, words, className = "") => Object.assign(document.createElement(tag), { textContent: words, className });
document.body.style.setProperty("--number", (at < 0 ? experiments.length : at) + 1);

experiments.forEach(({ slug, title }, i) => {
  const link = element("a", "");
  link.href = `../../experiments/${slug}/index.html`;
  link.append(element("span", i + 1, "number"), element("span", title, "name"));
  if (i === at) link.setAttribute("aria-current", "page");
  list.append(document.createElement("li"));
  list.lastChild.append(link);
});
names.append(list);

// After the last piece comes the score again.
const next = experiments[at + 1], row = element("section", "", "next"), way = element("a", next?.title ?? "A-Lab");
way.href = next ? `../../experiments/${next.slug}/index.html` : "../../index.html";
row.append(element("p", "Next"), element("h2", ""), element("p", next?.line ?? "The score they all belong to."));
row.children[1].append(way);
notes.append(row);

// The notes begin below the window, so the first screen says that they are there.
const down = element("a", notes.getAttribute("aria-label"), "down");
down.href = "#notes";
down.addEventListener("click", (event) => {
  event.preventDefault(); // the address stays that of the piece
  notes.tabIndex = -1;
  notes.focus({ preventScroll: true });
  notes.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
});
names.append(down);

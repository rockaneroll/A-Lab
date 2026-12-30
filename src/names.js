// The list at the top of every piece: the lab, then all pieces with their numbers. The open one is marked, and its number heads the rows of the panel.
import { experiments } from "./site.js";

const open = document.querySelector("h1").textContent, list = document.createElement("ol");
experiments.forEach(({ slug, title }, i) => {
  const link = document.createElement("a"), number = document.createElement("span"), name = document.createElement("span");
  link.href = `../../experiments/${slug}/index.html`;
  [number.className, name.className] = ["number", "name"];
  [number.textContent, name.textContent] = [i + 1, title];
  link.append(number, name);
  if (title === open) link.setAttribute("aria-current", "page");
  list.append(document.createElement("li"));
  list.lastChild.append(link);
});
document.querySelector("#names").append(list);
const at = experiments.findIndex(({ title }) => title === open);
document.querySelector("main").style.setProperty("--number", (at < 0 ? experiments.length : at) + 1);

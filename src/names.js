// The list of names on every page but the home page: A-Lab, then every piece. The open one is the heading.
import { experiments } from "./site.js";

const list = document.querySelector("#names"), open = list.querySelector("h1");
let ahead = true;
for (const { slug, title } of experiments) {
  if (title === open.textContent) { ahead = false; continue; }
  const link = document.createElement("a");
  link.href = `../../experiments/${slug}/index.html`;
  link.textContent = title;
  if (ahead) open.before(link); else list.append(link);
}

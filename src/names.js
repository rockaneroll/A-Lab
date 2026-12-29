// The list of names on every page: home, then every piece. The open one is the heading.
import { experiments } from "./site.js";

const list = document.querySelector("#names"), open = list.querySelector("h1");
const home = document.body.classList.contains("hub");
let ahead = !home;
for (const { slug, title } of experiments) {
  if (title === open.textContent) { ahead = false; continue; }
  const link = document.createElement("a");
  link.href = `${home ? "" : "../../"}experiments/${slug}/index.html`;
  link.textContent = title;
  if (ahead) open.before(link); else list.append(link);
}

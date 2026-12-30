// The list of pieces, in place of the plain one that stands in the page for whoever reads it without scripts. It needs no other file than the names, so that the page leads everywhere even if a drawing fails.
import { experiments, site } from "../site.js";

const source = document.querySelector("#source"), list = document.querySelector("#specimens");
if (source) source.href = site.source;
list.replaceChildren();

export const items = experiments.map(({ slug, title, line }, i) => {
  const item = document.createElement("li");
  item.innerHTML = `<a><span class="number">${i + 1}</span><h2>${title}</h2><p class="line">${line}</p><span class="live" aria-hidden="true"></span><div class="window"><canvas aria-hidden="true"></canvas></div></a>`;
  item.firstChild.href = `experiments/${slug}/index.html`;
  list.append(item);
  return item;
});

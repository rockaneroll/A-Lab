import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { traded } from "../experiments/waveless/jitter.js";
import { linear, shade } from "../src/lines.js";
import { experiments, site } from "../src/site.js";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)))
  .filter((path) => !/^(\.git|node_modules)\//.test(path));
const pages = files.filter((path) => path.endsWith(".html"));

test("every experiment on the home page has its own page and its own window, and every page is listed", async () => {
  const folders = readdirSync(join(root, "experiments"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  assert.deepEqual([...experiments.map(({ slug }) => slug), "starter"].sort(), folders);
  for (const { slug, title, line } of experiments) assert.ok(title && line, `${slug} needs a title and a line`);
  for (const slug of folders) {
    assert.ok(existsSync(join(root, "experiments", slug, "index.html")), `${slug} has no index.html`);
    assert.equal(typeof (await import(`../experiments/${slug}/preview.js`)).preview, "function", `${slug} has no preview`);
  }
});

test("every page that bends lines sets every value its field asks for, and no others", () => {
  const drawn = files.filter((path) => /^experiments\/.*\/(main|preview)\.js$/.test(path) && /\blines\(canvas, /.test(read(path)));
  assert.ok(drawn.length >= 7);
  for (const path of drawn) {
    // The field is written out in the call, or it is a constant of this file or of one it imports.
    const js = read(path), name = js.match(/\blines\(canvas, (\w+)\)/)?.[1];
    const from = name && js.match(new RegExp(`import \\{ ${name} \\} from "(\\.[^"]+)"`))?.[1];
    const glsl = (from ? read(join(dirname(path), from)) : js).match(name ? new RegExp(`const ${name} = \`([^\`]+)\``) : /lines\(canvas, `([^`]+)`/)[1];
    const asked = [...glsl.matchAll(/^uniform \w+ ([^;]+);/gm)].flatMap((m) => m[1].split(", ")).map((asks) => asks.replace(/\[.*/, ""));
    const given = [...js.replace(glsl, "").matchAll(/\b(u[A-Z]\w*):/g)].map((m) => m[1]).filter((name) => name !== "uSplit");
    assert.deepEqual(given.sort(), asked.sort(), path);
  }
});

test("a line's colour runs from faint to full in even steps of light", () => {
  assert.equal(shade("#00539b", "#e2e6ed", 0), "#00539b");
  assert.equal(shade("#00539b", "#e2e6ed", 1), "#e2e6ed");
  assert.ok(linear(shade("#000000", "#ffffff", Math.SQRT1_2)).every((v) => Math.abs(v - 0.5) < 0.01));
});

test("every script parses and imports only what is exported", () => {
  for (const path of files.filter((file) => file.endsWith(".js"))) {
    const { status, stderr } = spawnSync(process.execPath, ["--check", join(root, path)], { encoding: "utf8" });
    assert.equal(status, 0, stderr);
    for (const [, names, from] of read(path).matchAll(/^import \{([^}]+)\} from "(\.[^"]+)"/gm)) {
      const source = read(join(dirname(path), from));
      for (const name of names.split(",").map((n) => n.trim())) {
        assert.match(source, new RegExp(`^export (async )?(const|let|function|class) ${name}\\b`, "m"), `${path}: ${from} has no ${name}`);
      }
    }
  }
});

test("local links and imports resolve from any subfolder", () => {
  for (const path of files.filter((file) => /\.(html|js|css|md)$/.test(file) && !file.startsWith("test/"))) {
    const links = [...read(path).matchAll(/(?:src|href)="([^"#]+)"|from "(\.[^"]+)"|url\("([^"]+)"\)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    if (path.endsWith(".md")) links.push(...[...read(path).matchAll(/\]\(([^)#]+)\)/g)].map((m) => m[1]));
    for (const link of links) {
      assert.ok(!link.startsWith("/"), `${path}: ${link} breaks when the site lives in a subfolder`);
      if (/^https?:/.test(link)) continue;
      assert.ok(existsSync(join(root, dirname(path), link)), `${path}: ${link} does not exist`);
    }
  }
});

test("pages load nothing from other servers", () => {
  for (const path of files.filter((file) => /\.(html|js|css)$/.test(file) && !file.startsWith("test/"))) {
    const allowed = [site.source, site.address, "http://www.w3.org/2000/svg"];
    // Read by whoever lists the page or shows a shared link, and never fetched by the page itself.
    const text = read(path).replace(/<meta property="og:(url|image)" content="[^"]+">|<link rel="canonical" href="[^"]+">|<script type="application\/ld\+json">[^<]+<\/script>/g, "");
    const urls = [...text.matchAll(/https?:\/\/[^\s"'`)<]+/g)].map(([url]) => url).filter((url) => !allowed.includes(url));
    assert.deepEqual(urls, [], path);
  }
});

test("every page names itself, scales on phones and leads home", () => {
  for (const path of pages) {
    const html = read(path);
    assert.match(html, /<html lang="\w+">/, path);
    assert.match(html, /<title>[^<]+<\/title>/, path);
    assert.match(html, /<meta name="description" content="[^"]{10,}">/, path);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, path);
    assert.equal((html.match(/<h1>/g) ?? []).length, 1, path);
    if (path !== "index.html") assert.ok(html.includes(`<a href="${relative(dirname(path), "index.html")}">`), path);
    assert.ok(html.includes(`<link rel="apple-touch-icon" href="${relative(dirname(path), "assets/touch.png")}">`), path);
    if (!path.includes("starter")) assert.doesNotMatch(html, /New piece|Say what/, `${path} still has the starter's words`);
  }
});

test("a shared link shows the page's own name and picture", () => {
  const { address } = site, cname = join(root, "CNAME");
  if (existsSync(cname)) assert.equal(address, `https://${readFileSync(cname, "utf8").trim()}/`);
  for (const slug of ["", ...experiments.map((piece) => piece.slug)]) {
    const folder = slug && `experiments/${slug}/`, html = read(`${folder}index.html`), says = (name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`))?.[1];
    assert.equal(says("og:title"), html.match(/<title>([^<]+)</)[1], folder);
    assert.equal(says("og:description"), says("description"), folder);
    assert.equal(says("og:url"), address + folder);
    assert.equal(says("twitter:card"), "summary_large_image", folder);
    const picture = `assets/cards/${slug || "home"}.png`, bytes = readFileSync(join(root, picture));
    assert.equal(says("og:image"), address + picture);
    assert.deepEqual([bytes.toString("latin1", 1, 4), bytes.readUInt32BE(16), bytes.readUInt32BE(20)], ["PNG", 1200, 630], picture);
    assert.ok(bytes.length < 300_000, `${picture} is too heavy`);
  }
});

test("whoever lists the lab finds every page, under one address, with its name, its line and its maker", () => {
  const { address } = site, folders = ["", ...experiments.map(({ slug }) => `experiments/${slug}/`)];
  for (const folder of folders) {
    const html = read(`${folder}index.html`), says = (name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`))?.[1];
    assert.ok(html.includes(`<link rel="canonical" href="${address}${folder}">`), folder);
    const card = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.deepEqual([card.url, card.description, card.image], [address + folder, says("description"), says("og:image")], folder);
    assert.equal(card.name, html.match(/<h1>([^<]+)</)[1], folder);
    assert.equal(card.author.name, says("author"), folder);
  }
  assert.deepEqual([...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc), folders.map((folder) => address + folder));
  assert.ok(read("robots.txt").includes(`Sitemap: ${address}sitemap.xml\n`));
  assert.deepEqual([...readFileSync(join(root, "favicon.ico")).subarray(0, 6)], [0, 0, 1, 0, 3, 0], "an icon in three sizes");
});

test("without scripts the front page still names every piece and leads to it, and every piece says how it works", () => {
  const list = read("index.html").match(/<ol id="specimens">([^]*?)<\/ol>/)[1];
  assert.deepEqual([...list.matchAll(/<a href="experiments\/([^/]+)\/index\.html"><h2>([^<]+)<\/h2><p class="line">([^<]+)<\/p><\/a>/g)].map(([, slug, title, line]) => ({ slug, title, line })), experiments);
  for (const { slug } of experiments) {
    const notes = read(`experiments/${slug}/index.html`).match(/<aside id="notes"[^>]*>([^]*?)<\/aside>/)[1];
    assert.ok(notes.match(/<h2>[^<]+<\/h2>\n\s+<p>[^<]{120,}<\/p>/g)?.length >= 2, slug);
  }
});

test("an address that leads nowhere gets a page of the lab, from any depth", () => {
  const html = read("404.html"), script = html.match(/<script>([^]*?)<\/script>\n/)[1];
  for (const [hostname, pathname, base] of [
    ["alab.anthonyai.online", "/nothing/at/all", "/"], ["localhost", "/404.html", "/"],
    ["someone.github.io", "/A-Lab/experiments/nothing", "/A-Lab/"],
  ]) {
    const written = [], write = (what) => written.push(what);
    new Function("location", "document", script)({ hostname, pathname }, { createElement: () => ({}), head: { append: write }, write });
    assert.equal(written[0].href, base, `${hostname}${pathname}`);
    assert.match(written[1], /<script type="module" src="src\/home\/main\.js"><\/script>$/);
  }
  assert.ok(!/(src|href)="/.test(html.slice(0, html.indexOf("<script>"))), "nothing is asked for before the lab's folder is known");
});

test("quiet words can be read on both grounds", () => {
  const css = read("src/style.css"), blue = (name) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))[1];
  const [ground, faint, ink, quiet] = ["ground", "faint", "ink", "quiet"].map(blue);
  const shine = (hex) => linear(hex).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0) + 0.05;
  const contrast = (a, b) => Math.max(shine(a) / shine(b), shine(b) / shine(a));
  const after = traded({ ground, faint, ink, quiet });
  assert.deepEqual([after["--ground"], after["--faint"]], [faint, ground]);
  for (const [word, on] of [[ink, ground], [quiet, ground], [ink, after["--ground"]], [after["--quiet"], after["--ground"]]]) {
    assert.ok(contrast(word, on) >= 4.5, `${word} on ${on}: ${contrast(word, on).toFixed(2)}`);
  }
});

test("on a panel the quiet buttons take no more room than their words", () => {
  // The rule for the solid buttons must leave them out, for it weighs more than their own.
  for (const [, selector] of read("src/panel.css").matchAll(/([^{}\n]*\.controls button[^{]*)\{[^}]*min-width/g)) assert.ok(selector.includes(":not(.aside)"), selector);
  assert.match(read("src/panel.css"), /^\.aside \{ min-width: 0;/m);
});

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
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
    const allowed = [site.source, "http://www.w3.org/2000/svg"];
    const urls = [...read(path).matchAll(/https?:\/\/[^\s"'`)<]+/g)].map(([url]) => url).filter((url) => !allowed.includes(url));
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
    if (path !== "index.html") assert.match(html, /<a href="\.\.\/\.\.\/index\.html">/, path);
    if (!path.includes("starter")) assert.doesNotMatch(html, /New piece|Say what/, `${path} still has the starter's words`);
  }
});

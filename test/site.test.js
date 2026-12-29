import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fragment, GLYPHS } from "../src/hub.glsl.js";
import { experiments, site } from "../src/site.js";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)))
  .filter((path) => !/^(\.git|node_modules)\//.test(path));
const pages = files.filter((path) => path.endsWith(".html"));

test("every experiment on the home page has its own page, and every page is listed", () => {
  const folders = readdirSync(join(root, "experiments"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "starter").map((entry) => entry.name).sort();
  assert.deepEqual(experiments.map(({ slug }) => slug).sort(), folders);
  for (const { slug, title, line, glyph } of experiments) {
    assert.ok(title && line, `${slug} needs a title and a line`);
    assert.ok(existsSync(join(root, "experiments", slug, "index.html")), `${slug} has no index.html`);
    assert.ok(glyph === undefined || GLYPHS.includes(glyph), `${slug} asks for an unknown glyph: ${glyph}`);
  }
});

test("the shader draws every glyph by its own number", () => {
  GLYPHS.slice(0, -1).forEach((_, i) => assert.match(fragment, new RegExp(`id == ${i}\\b`)));
  assert.doesNotMatch(fragment, new RegExp(`id == ${GLYPHS.length - 1}\\b`), "the last glyph is the fall-through");
});

test("the home page sets every value the shader asks for, and no others", () => {
  const asked = [...fragment.matchAll(/^uniform \w+ ([^;]+);/gm)].flatMap((m) => m[1].split(", ")).filter((name) => name !== "uRes");
  const given = [...read("src/hub.js").split("view.draw(")[1].matchAll(/\b(u[A-Z]\w*):/g)].map((m) => m[1]);
  assert.deepEqual(given.sort(), asked.sort());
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
  for (const path of files.filter((file) => /\.(html|js|css)$/.test(file) && !file.startsWith("test/"))) {
    const links = [...read(path).matchAll(/(?:src|href)="([^"#]+)"|from "(\.[^"]+)"|url\("([^"]+)"\)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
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

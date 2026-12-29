import { lookAt, toTray } from "./camera.js";
import { fragment, GLYPHS, vertex } from "./hub.glsl.js";
import { calm, loop } from "./loop.js";
import { shaderCanvas } from "./shader.js";
import { experiments, site } from "./site.js";

const canvas = document.querySelector("canvas");
const list = document.querySelector("#experiments");
document.querySelector("#source").href = site.source;

const morph = { from: 0, to: 0, mix: 1, want: 0 };
for (const { slug, title, line, glyph } of experiments) {
  const link = document.createElement("a");
  link.href = `experiments/${slug}/index.html`;
  link.innerHTML = "<strong></strong><span></span>";
  link.firstChild.textContent = title;
  link.lastChild.textContent = line;
  const shape = Math.max(0, GLYPHS.indexOf(glyph));
  for (const on of ["pointerenter", "focus"]) link.addEventListener(on, () => { morph.want = shape; });
  for (const off of ["pointerleave", "blur"]) link.addEventListener(off, () => { morph.want = 0; });
  list.append(document.createElement("li"));
  list.lastChild.append(link);
}

const view = shaderCanvas(canvas, vertex, fragment);
document.body.classList.toggle("flat", !view);

const pointer = { x: 0, y: 0, seen: -Infinity };
addEventListener("pointermove", (e) => { Object.assign(pointer, { x: e.clientX, y: e.clientY, seen: performance.now() }); });
addEventListener("pointerdown", (e) => { Object.assign(pointer, { x: e.clientX, y: e.clientY, seen: performance.now() }); });

const magnet = { x: 0.6, z: 0.2, pull: 0 };
const ground = getComputedStyle(document.body).getPropertyValue("--ground-linear").split(",").map(Number);

function frame(dt, time) {
  const { clientWidth: width, clientHeight: height } = canvas;
  // Beside the list where there is width for it, above the list where there is not.
  const wide = width > height * 0.8, head = 56, room = list.getBoundingClientRect().top - head;
  const camera = lookAt([0, 4.1, 2.7], [0, 0, 0.05], wide ? 2.9 : 3.3 * Math.min(1, room / (0.7 * width)));
  const shift = wide ? [Math.min(width / height, 2) * 0.4, 0] : [0, toTray(camera, width / 2, head + room / 2, width, height)[1]];

  // Follow the hand; after a few quiet seconds, drift over the shape alone.
  const idle = performance.now() - pointer.seen > 3500;
  let goal = idle ? null : toTray(camera, pointer.x, pointer.y, width, height);
  if (!goal) goal = calm() ? [shift[0] + 0.4, 0.3] : [shift[0] + 0.8 * Math.sin(time * 0.5), shift[1] + 0.7 * Math.sin(time * 0.83)];
  const ease = 1 - Math.exp(-dt * (idle ? 1.6 : 9));
  magnet.x += (goal[0] - magnet.x) * ease;
  magnet.z += (goal[1] - magnet.z) * ease;
  magnet.pull += ((idle ? 0.7 : 1) - magnet.pull) * ease;

  if (morph.mix >= 1 && morph.want !== morph.to) Object.assign(morph, { from: morph.to, to: morph.want, mix: 0 });
  const hurry = morph.want === morph.to ? 1.7 : 5;
  morph.mix = calm() ? 1 : Math.min(1, morph.mix + dt * hurry);

  view.draw({
    uTime: calm() ? 1 : time, uPull: magnet.pull, uMagnet: [magnet.x, magnet.z], uShift: shift, uGround: ground,
    uFrom: morph.from, uTo: morph.to, uMix: morph.mix, uFocal: camera.focal,
    uEye: camera.eye, uRight: camera.right, uUp: camera.up, uFwd: camera.fwd,
  }, dt);
}
if (view) loop(frame);

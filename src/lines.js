// The whole lab is one family of parallel lines. Nothing is drawn on top of
// them: a shape is only where the lines bend, and how heavy they are there.
import { shaderCanvas } from "./shader.js";

const light = (byte) => { const v = byte / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const byte = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** "#00539b" as linear light, [r, g, b]. */
export const linear = (hex) => [1, 3, 5].map((i) => light(parseInt(hex.slice(i, i + 2), 16)));

/** Colour of a line of weight 0 (faint) to 1 (full), mixed as light. */
export function shade(faint, ink, weight) {
  const a = linear(faint), b = linear(ink), k = weight * weight;
  return `#${a.map((v, i) => byte(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

/** Share of the gap between two lines that a line fills, at weight 0 and at weight 1. */
export const THIN = 0.13;
export const FULL = 0.5;

/** The line spacing in CSS pixels and the four colours, as style.css sets them for the page or for one element. */
export function page(element = document.body) {
  const style = getComputedStyle(element), css = (name) => style.getPropertyValue(name).trim();
  return { pitch: parseFloat(css("--pitch")), ground: css("--ground"), faint: css("--faint"), quiet: css("--quiet"), ink: css("--ink") };
}

const vertex = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const before = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uGround, uFaint, uInk;
uniform float uPitch, uOpen, uSplit;
out vec4 color;
const float PI = 3.14159265;
`;

const after = `
// Place across the family (whole numbers are line centres), and weight.
vec2 across(vec2 at) {
  vec2 p = (2.0 * at - uRes) / min(uRes.x, uRes.y), f = field(p) * uOpen;
  return vec2((p.x + f.x) / uPitch, f.y);
}
void main() {
  vec2 here = across(gl_FragCoord.xy);
  vec2 turn = vec2(across(gl_FragCoord.xy + vec2(1, 0)).x, across(gl_FragCoord.xy + vec2(0, 1)).x) - here.x;
  float rate = clamp(length(turn), 1e-4, 3.0), weight = clamp(here.y, 0.0, 1.0);
  float width = mix(${THIN.toFixed(2)}, ${FULL.toFixed(2)}, clamp(here.y, 0.0, 2.0)) * clamp(1.0 + here.y, 0.0, 1.0);
  // Four looks per pixel, and an even tone where lines crowd closer than pixels.
  float cover = 0.0;
  for (int i = 0; i < 4; i++) {
    float u = here.x + dot(turn, vec2(i & 1, i >> 1) * 0.5 - 0.25);
    float line = floor(u + 0.5), odd = mod(line, 2.0);
    cover += smoothstep(0.35 * rate, -0.35 * rate, abs(u - line) - 0.5 * width * mix(1.0, uSplit, odd)) * mix(1.0, min(1.0, uSplit * 8.0), odd);
  }
  cover = mix(cover * 0.25, width * (0.5 + 0.5 * uSplit), smoothstep(0.42, 0.9, rate));
  vec3 c = mix(uGround, mix(uFaint, uInk, weight * weight), cover);
  color = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
}`;

/**
 * Draws the lines, bent by a piece's own GLSL: `vec2 field(vec2 p)`, plus any
 * uniforms it needs. p runs from -1 to 1 over the short side, y up. The answer
 * is how far the lines move sideways there, and their weight: 0 faint, 1 full,
 * above 1 thicker still, -1 none. Returns null when WebGL2 is missing.
 */
export function lines(canvas, field) {
  const view = shaderCanvas(canvas, vertex, before + field + after);
  document.body.classList.toggle("flat", !view);
  if (!view) return null;
  return {
    /** open: 0 is straight lines, 1 the whole form. The colours are the page's at this moment, so a piece may change them as it goes. */
    draw(values, open, dt) {
      const { pitch, ground, faint, ink } = page(canvas), uPitch = (2 * pitch) / Math.min(canvas.clientWidth, canvas.clientHeight);
      view.draw({ uGround: linear(ground), uFaint: linear(faint), uInk: linear(ink), uSplit: 1, uPitch, uOpen: open, ...values }, dt);
    },
  };
}

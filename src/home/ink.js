// Lays the marks of the engraver on a canvas, all of them in one call.
import { page } from "../lines.js";
import { build } from "../shader.js";

const vertex = `#version 300 es
layout(location = 0) in vec4 ends;
layout(location = 1) in vec3 more;
uniform vec2 uRes;
out vec2 at;
flat out vec4 e;
flat out vec3 m;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1), lo = ends.xy, hi = ends.zw;
  float kind = more.x, w = more.y;
  if (kind == 0.0) { lo.y = min(ends.y, ends.w) - 0.5 * w; hi.y = max(ends.y, ends.w) + 0.5 * w; }
  else if (kind == 1.0) { lo.x = ends.x - 0.5 * w; hi.x = ends.x + 0.5 * w; }
  else if (kind == 5.0) { lo.y += min(w, 0.0) - 1.0; hi.y += max(w, 0.0) + 1.0; }
  else { float r = 1.1 * max(ends.z, ends.w); lo = ends.xy - r; hi = ends.xy + r; }
  at = mix(lo - 1.0, hi + 1.0, corner);
  e = ends;
  m = more;
  gl_Position = vec4(at / uRes * vec2(2, -2) + vec2(-1, 1), 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 at;
flat in vec4 e;
flat in vec3 m;
uniform float uScale;
uniform vec3 uFaint, uInk;
out vec4 color;
// Every shape is measured as its distance from the outline in pixels, negative inside.
float head(vec2 p, vec2 r) {
  const float c = 0.929, s = -0.371;
  p = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
  float k = length(p / r);
  return k * (k - 1.0) / max(length(p / (r * r)), 1e-4);
}
float bow(vec2 p, vec2 to, float high, float wide) {
  float t = clamp(p.x / to.x, 0.0, 1.0), slope = (to.y + 4.0 * high * (1.0 - 2.0 * t)) / to.x;
  float d = abs(p.y - to.y * t - 4.0 * high * t * (1.0 - t)) / sqrt(1.0 + slope * slope) - 0.5 * wide;
  return max(d, max(-p.x, p.x - to.x));
}
float cross_(vec2 p, vec2 r) {
  vec2 q = abs(p), n = normalize(r.yx);
  return max(abs(q.x * n.x - q.y * n.y) - 0.2 * r.y, max(q.x - r.x, q.y - r.y));
}
void main() {
  vec2 p = at - e.xy;
  float d;
  if (m.x == 0.0) d = bow(p, e.zw - e.xy, 0.0, m.y);
  else if (m.x == 1.0) d = max(abs(p.x) - 0.5 * m.y, max(-p.y, at.y - e.w));
  else if (m.x == 2.0) d = head(p, e.zw);
  else if (m.x == 3.0) d = max(abs(p.x) - e.z, abs(p.y) - e.w);
  else if (m.x == 4.0) d = cross_(p, e.zw);
  else if (m.x == 5.0) d = bow(p, e.zw - e.xy, m.y, 1.4);
  else d = length(p) - e.z;
  color = vec4(m.z < 0.0 ? uFaint : uInk, 1.0) * clamp(0.5 - d * uScale, 0.0, 1.0) * abs(m.z);
}`;

/** "#00539b" as [r, g, b], each 0 to 1. */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Returns a function that draws a list of marks on the canvas, or null when WebGL2 is missing. The colours are the page's at that moment. */
export function ink(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
  const program = gl && build(gl, vertex, fragment);
  if (!program) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [at, size, from] of [[0, 4, 0], [1, 3, 16]]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, from);
    gl.vertexAttribDivisor(at, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [size, dense, dim, full] = ["uRes", "uScale", "uFaint", "uInk"].map((name) => gl.getUniformLocation(program, name));

  return ({ data, count }) => {
    const { faint, ink } = page(canvas), { clientWidth: w, clientHeight: h } = canvas, scale = Math.min(devicePixelRatio || 1, 2);
    const [width, height] = [Math.round(w * scale), Math.round(h * scale)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.viewport(0, 0, width, height);
    gl.uniform2f(size, w, h);
    gl.uniform1f(dense, scale);
    gl.uniform3fv(dim, rgb(faint));
    gl.uniform3fv(full, rgb(ink));
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 7), gl.DYNAMIC_DRAW);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
}

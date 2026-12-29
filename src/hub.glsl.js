// Ferrofluid on an enamel tray. The fluid is a height field: a glyph gives the
// puddle its outline, a hexagonal lattice gives it spikes, the magnet decides
// how tall they stand.
export const GLYPHS = ["home", "plate", "rings", "wedge"];

export const vertex = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

export const fragment = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uPull, uMix, uFocal;
uniform vec2 uMagnet, uShift;
uniform int uFrom, uTo;
uniform vec3 uEye, uRight, uUp, uFwd, uGround;
out vec4 outColor;

const float TOP = 0.95;

float bar(vec2 p, vec2 a, vec2 b, float r) {
  vec2 q = p - a, d = b - a;
  return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r;
}

float glyph(vec2 p, int id) {
  if (id == 0) { // the letter A
    float legs = min(bar(p, vec2(0.0, -1.0), vec2(-0.8, 0.95), 0.235),
                     bar(p, vec2(0.0, -1.0), vec2(0.8, 0.95), 0.235));
    return min(legs, bar(p, vec2(-0.42, 0.38), vec2(0.42, 0.38), 0.17));
  }
  if (id == 1) { // a plate figure: two crossed curves inside a square
    float cross = abs(abs(p.x) - abs(p.y)) * 0.707 - 0.1;
    vec2 q = abs(p) - 0.98;
    float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return min(max(cross, box), abs(length(p) - 0.62) - 0.11);
  }
  if (id == 2) { // ink rings, pulled sideways by a comb
    p.x += 0.13 * sin(p.y * 3.6 + 0.4);
    float a = abs(length(p) - 1.0) - 0.11;
    float b = abs(length(p - vec2(0.07, 0.04)) - 0.6) - 0.11;
    return min(min(a, b), length(p - vec2(0.12, 0.07)) - 0.24);
  }
  // a wedge of glass with a beam through it
  vec2 q = vec2(abs(p.x), p.y + 0.25);
  float tri = max(q.x * 0.866 + q.y * -0.5 - 0.42, q.y - 0.86);
  tri = max(tri, -(tri + 0.2));
  return min(tri, bar(p, vec2(-1.35, 0.32), vec2(1.35, 0.02), 0.07));
}

float outline(vec2 p) {
  p -= uShift;
  return mix(glyph(p, uFrom), glyph(p, uTo), smoothstep(0.0, 1.0, uMix));
}

float lattice(vec2 p) {
  float s = cos(p.x) + cos(dot(p, vec2(-0.5, 0.866))) + cos(dot(p, vec2(-0.5, -0.866)));
  return (s + 1.5) / 4.5;
}

float height(vec2 p) {
  vec2 toMagnet = p - uMagnet;
  float field = uPull * exp(-dot(toMagnet, toMagnet) * 1.9);
  float d = outline(p) - 0.09 * field + 0.012 * sin(p.x * 5.0 + uTime) * sin(p.y * 4.0 - uTime * 0.8);
  float t = clamp(-d / 0.2, 0.0, 1.0);
  float body = 0.17 * sqrt(t * (2.0 - t));
  // Spikes lean away from the magnet, so the lattice opens up around it.
  vec2 q = p - toMagnet * 0.16 * field;
  float spike = pow(lattice(q * 44.0), 1.7);
  float swell = 0.5 + 0.5 * sin(uTime * 0.7 + p.x * 2.0 + p.y * 1.3);
  float tall = 0.012 + 0.016 * swell + 0.52 * field * field + 0.1 * field;
  return body * (1.0 - 0.45 * field) + smoothstep(0.0, 0.8, t) * spike * tall;
}

vec3 normalAt(vec2 p) {
  const float e = 0.004;
  return normalize(vec3(height(p - vec2(e, 0)) - height(p + vec2(e, 0)), 2.0 * e,
                        height(p - vec2(0, e)) - height(p + vec2(0, e))));
}

float strip(float x, float c, float w, float soft) {
  return smoothstep(w + soft, w, abs(x - c));
}

// A photographer's tent: two softboxes overhead, two tall ones standing at the
// horizon (they draw the streaks down each spike), the tray colour below.
vec3 studio(vec3 r) {
  vec2 q = r.xz / max(r.y, 0.08);
  float key = strip(q.x + q.y * 0.35, -0.75, 0.3, 0.12) * strip(q.y, 0.0, 2.6, 0.7);
  float rim = strip(q.x - q.y * 0.2, 1.25, 0.12, 0.08) * strip(q.y, -0.3, 1.8, 0.5);
  float around = atan(r.x, -r.z);
  float wall = strip(r.y, 0.22, 0.34, 0.16);
  float left = strip(around, -1.15, 0.2, 0.1) * wall;
  float right = strip(around, 1.9, 0.1, 0.06) * wall;
  vec3 sky = mix(uGround * 0.07, vec3(0.05, 0.045, 0.06), smoothstep(-0.3, 0.2, r.y));
  return sky + step(0.0, r.y) * (vec3(1.55, 1.5, 1.45) * key + vec3(1.0, 1.05, 1.15) * rim)
    + vec3(1.35, 1.3, 1.25) * left + vec3(0.8, 0.9, 1.1) * right;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / min(uRes.x, uRes.y);
  vec3 rd = normalize(uRight * uv.x + uUp * uv.y + uFwd * uFocal);
  float t = max(0.0, (TOP - uEye.y) / rd.y);
  float floorT = -uEye.y / rd.y;
  bool wet = false;
  float last = t;
  for (int i = 0; i < 110; i++) {
    vec3 p = uEye + rd * t;
    float gap = p.y - height(p.xz);
    if (gap < 0.0015) { wet = true; break; }
    last = t;
    t += max(gap * 0.34, 0.0025);
    if (t > floorT) break;
  }
  vec3 color;
  if (wet) {
    for (int i = 0; i < 5; i++) {
      float mid = 0.5 * (last + t);
      vec3 p = uEye + rd * mid;
      if (p.y < height(p.xz)) t = mid; else last = mid;
    }
    vec3 p = uEye + rd * t;
    wet = height(p.xz) > 0.004;
  }
  if (wet) {
    vec3 p = uEye + rd * t;
    vec3 n = normalAt(p.xz);
    vec3 r = reflect(rd, n);
    float fresnel = 0.16 + 0.84 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    float cavity = smoothstep(-0.02, 0.3, p.y + 0.1);
    color = vec3(0.006, 0.005, 0.008) + studio(r) * fresnel * mix(0.45, 1.0, cavity);
    color += vec3(1.3) * pow(max(dot(r, normalize(vec3(-0.5, 0.8, -0.25))), 0.0), 220.0);
    vec3 halfway = normalize(normalize(vec3(-0.75, 0.55, 0.6)) - rd);
    color += vec3(0.62, 0.6, 0.6) * pow(max(dot(n, halfway), 0.0), 70.0);
    color += uGround * 0.35 * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * (1.0 - cavity);
  } else {
    vec3 p = uEye + rd * floorT;
    float d = max(outline(p.xz), 0.0);
    float shade = 1.0 - 0.55 * exp(-d * 9.0) - 0.2 * exp(-d * 2.2);
    vec2 lee = p.xz + vec2(-0.1, -0.05);
    shade *= 1.0 - 0.3 * smoothstep(0.1, -0.08, outline(lee));
    float sheen = strip(p.x + p.z * 0.35, -2.1, 0.3, 2.2) * 0.022;
    float fall = 1.0 - 0.07 * dot(p.xz * 0.45, p.xz * 0.45);
    color = uGround * shade * clamp(fall, 0.6, 1.0) + sheen;
  }
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  color += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 90.0;
  outColor = vec4(color, 1.0);
}`;

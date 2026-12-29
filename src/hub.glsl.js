// The forms the lines take on the home page. Each glyph has a number, its place in this list.
export const GLYPHS = ["home", "plate", "flow", "focus", "swell"];

export const field = `
uniform vec2 uHand;
uniform float uTime, uMix;
uniform int uFrom, uTo;

float along(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }

// A colossal A, folded out of the page. The hand sets how deep.
vec2 home(vec2 p) {
  bool tall = uRes.y > uRes.x;
  float foot = tall ? -1.18 : -1.35, bar = tall ? -0.42 : -0.5;
  vec2 top = tall ? vec2(0.02, 1.3) : vec2(0.05, 1.05);
  vec2 left = vec2(-1.02, foot), right = vec2(tall ? 1.06 : 1.12, foot);
  float high = (bar - foot) / (top.y - foot), away = min(along(p, left, top), along(p, top, right));
  float fold = max(0.31 - min(away, along(p, mix(left, top, high), mix(right, top, high))), 0.0);
  return vec2(-1.25 * fold * (1.0 + 0.12 * sin(uTime * 0.4) + 0.5 * uHand.x), smoothstep(0.0, 0.02, fold) * (0.55 + 0.45 * smoothstep(0.0, 0.31, fold)));
}
float ring(vec2 q, float m, float n) { return cos(m * PI * q.x) * cos(n * PI * q.y) - cos(n * PI * q.x) * cos(m * PI * q.y); }
vec2 plate(vec2 p) {
  vec2 q = p / 2.3 + 0.5;
  float w = mix(ring(q, 3.0, 5.0), ring(q, 2.0, 5.0), 0.5 + 0.5 * sin(uTime * 0.16)) + 0.3 * ring(q, 1.0, 4.0);
  return vec2(0.17 * sqrt(w * w + 0.0025), 1.0 - smoothstep(0.0, 0.62, abs(w)));
}
vec2 flow(vec2 p) {
  vec2 q = p;
  float k = 1.0, a = 0.42;
  for (int i = 0; i < 4; i++) {
    q += a * vec2(sin(k * 1.9 * q.y + uTime * 0.08 + float(i) * 1.3), sin(k * 1.6 * q.x - uTime * 0.06 + float(i) * 2.1));
    k *= 1.45;
    a *= 0.62;
  }
  return vec2(q.x - p.x, 0.5 + 0.5 * sin(q.x * 5.0 + 0.6 * q.y));
}
// Through one lens, one point, and out again.
vec2 focus(vec2 p) {
  const float LENS = 0.8;
  float fall = max(0.62 - 0.1 * (1.0 - p.x * p.x) - p.y, 0.0), k = 1.0 - fall / (0.86 + 0.06 * sin(uTime * 0.3));
  float from = p.x / (k < 0.0 ? min(k, -0.012) : max(k, 0.012));
  if (fall == 0.0) return vec2(0.0, 0.12);
  if (abs(from) < LENS) return vec2(from - p.x, 0.35 + 0.65 * abs(from) / LENS);
  return vec2(0.0, abs(p.x) < LENS ? -1.0 : 0.05);
}
vec2 swell(vec2 p) {
  float far = 1.0 / (0.25 + max(1.3 - p.y, 0.05)), wave = sin(24.0 * far + p.x * 2.0 + uTime) * cos(p.x * 3.0 - uTime * 0.6 + far * 4.0);
  return vec2(0.09 * wave / (0.4 + far), 0.5 + 0.5 * wave);
}
vec2 form(int id, vec2 p) {
  if (id == 0) return home(p);
  if (id == 1) return plate(p);
  if (id == 2) return flow(p);
  if (id == 3) return focus(p);
  return swell(p);
}
vec2 field(vec2 p) {
  vec2 now = form(uTo, p);
  return uMix < 1.0 ? mix(form(uFrom, p), now, uMix) : now;
}`;

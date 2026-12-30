// The plate is as wide as the longer side of what it is drawn on. Its swing bends
// the lines; the sand lying on it makes them heavy.
export const plate = `
uniform sampler2D uSand;
uniform vec3 uFrom, uTo, uHand;
uniform float uMix, uSwing;
float swing(vec2 q, vec3 mode) {
  return cos(mode.y * PI * q.x) * cos(mode.x * PI * q.y) + mode.z * cos(mode.x * PI * q.x) * cos(mode.y * PI * q.y);
}
float lying(vec2 q) {
  float all = 2.0 * texture(uSand, q).r, cell = 1.0 / float(textureSize(uSand, 0).x);
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * PI / 6.0;
    all += texture(uSand, q + cell * (i % 2 == 0 ? 1.4 : 3.2) * vec2(cos(turn), sin(turn))).r;
  }
  return all / 14.0;
}
vec2 field(vec2 p) {
  float size = 2.0 * max(uRes.x, uRes.y) / min(uRes.x, uRes.y);
  vec2 q = p / size * vec2(1, -1) + 0.5, away = p - uHand.xy;
  float w = mix(swing(q, uFrom), swing(q, uTo), uMix), rate = PI * mix(uFrom.y, uTo.y, uMix) / size;
  float part = 0.14 * uHand.z * away.x / (length(away) + 0.05) * exp(-dot(away, away) / 0.03);
  return vec2(1.5 / rate * uSwing * (sqrt(w * w + 0.0025) - 0.05) - part, smoothstep(0.02, 0.25, lying(q)));
}`;

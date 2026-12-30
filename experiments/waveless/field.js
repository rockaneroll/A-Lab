// How the lines go round the letters and with the drums, for the page and for its window on the home page. `uSheet` is
// the sheet of letters, `uWave` what waves() says, `uCell` a cell in the shader's measure, `uFar` the reach of the band.
import { POINTS } from "./waves.js";

export const field = `
uniform sampler2D uSheet;
uniform vec4 uWave[${POINTS / 4}];
uniform float uCell, uFar;
float point(int i) { return uWave[i >> 2][i & 3]; }
vec2 field(vec2 p) {
  vec2 size = uRes / min(uRes.x, uRes.y);
  vec2 at = p / size * vec2(0.5, -0.5) + 0.5;
  float y = clamp(at.y, 0.0, 1.0) * ${POINTS - 1}.0;
  int i = min(int(y), ${POINTS - 2});
  float still = smoothstep(0.0, 1.0, texture(uSheet, at).b), wave = mix(point(i), point(i + 1), y - float(i)) * (1.0 - still);
  vec2 letter = texture(uSheet, at + vec2(0.5 * wave * uCell / size.x, 0.0)).rg;
  return vec2(wave * uCell, mix(0.2 * min(1.0, abs(wave) / uFar), 2.0 * letter.g, smoothstep(0.44, 0.56, letter.r)));
}`;

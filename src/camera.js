// One camera for both sides: the shader draws with it, the pointer reads through it.
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

export function lookAt(eye, target, focal) {
  const fwd = unit(target.map((x, i) => x - eye[i]));
  const right = unit(cross(fwd, [0, 1, 0]));
  return { eye, fwd, right, up: cross(right, fwd), focal };
}

/** Where a pixel (CSS px, y down) meets the tray, as [x, z]. */
export function toTray(camera, x, y, width, height) {
  const small = Math.min(width, height);
  const u = (2 * x - width) / small;
  const v = (height - 2 * y) / small;
  const ray = camera.fwd.map((f, i) => camera.right[i] * u + camera.up[i] * v + f * camera.focal);
  if (ray[1] >= -1e-4) return null;
  const t = -camera.eye[1] / ray[1];
  return [camera.eye[0] + ray[0] * t, camera.eye[2] + ray[2] * t];
}

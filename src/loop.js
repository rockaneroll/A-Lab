export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Calls draw(seconds since last frame, total seconds). Browsers pause it in hidden tabs, and it rests under another page. */
export function loop(draw) {
  let last = performance.now();
  let total = 0;
  const tick = (now) => {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    total += dt;
    if (!document.body.classList.contains("covered")) draw(dt, total);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

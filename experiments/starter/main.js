import { loop } from "../../src/loop.js";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const pointer = { x: innerWidth / 2, y: innerHeight / 2 };

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  context.scale(ratio, ratio);
}
addEventListener("resize", resize);
canvas.addEventListener("pointermove", (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }));
resize();

// Replace this with your own drawing. dt is seconds since the last frame.
const dot = { ...pointer };
loop((dt) => {
  const ease = 1 - Math.exp(-dt * 6);
  dot.x += (pointer.x - dot.x) * ease;
  dot.y += (pointer.y - dot.y) * ease;
  context.clearRect(0, 0, innerWidth, innerHeight);
  context.beginPath();
  context.arc(dot.x, dot.y, 48, 0, Math.PI * 2);
  context.fill();
});

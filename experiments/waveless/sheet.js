// The sheet of letters that nobody sees: the lines read it, and bend.
import { TALLER, WIDE } from "./relief.js";
import { CLEAR } from "./waves.js";

/** How heavy the lines are in a letter that goes with the waves, and in one that stands. */
export const FREE = 0.8;
export const FIRM = 1.12;

/** An empty sheet to lay letters on. */
export function clear(context) {
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#000";
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = "lighten";
}

/**
 * Lays a letter down with its middle at x, y: red is how deep inside it a point is, green the weight of the lines there,
 * and blue how still they lie, which is as far as it `stands`.
 */
export function lay(context, stamp, { char, x, y, cell, tall, weight = FREE, stands = 0 }) {
  const w = WIDE * cell, h = tall + TALLER * cell, room = Math.round(CLEAR * cell);
  context.drawImage(stamp(char, tall), x - w / 2, y - h / 2, w, h);
  context.fillStyle = `rgb(0 ${(255 * (weight + (FIRM - weight) * stands)) / 2} 0)`;
  context.fillRect(x - cell / 2, y - tall / 2 - 2, cell, tall + 4);
  if (stands < 0.01) return;
  context.globalAlpha = stands;
  context.drawImage(stamp(char, tall, room), x - cell / 2 - room, y - tall / 2 - room, cell + 2 * room, tall + 2 * room);
  context.globalAlpha = 1;
}

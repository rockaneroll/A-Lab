// Turns a flat letter into a ridge: how deep inside its outline each point is.

/**
 * Distance in pixels from the outline, positive inside, for an image given as
 * coverage from 0 to 1, row by row. Half-covered pixels lie on the outline.
 */
export function depth(cover, width) {
  const measure = (part) => {
    const far = part.map((c) => (c >= 1 ? 1e6 : c - 0.5)), last = far.length - 1;
    const pass = (i, to) => {
      if (part[i] < 1) return;
      const near = (step, cost) => { const v = far[i + to * step] + cost; if (v < far[i]) far[i] = v; };
      near(1, 1);
      near(width, 1);
      near(width + 1, Math.SQRT2);
      near(width - 1, Math.SQRT2);
    };
    for (let i = 0; i <= last; i++) pass(i, -1);
    for (let i = last; i >= 0; i--) pass(i, 1);
    return far;
  };
  const inside = measure(cover), outside = measure(cover.map((c) => 1 - c));
  return inside.map((v, i) => (cover[i] > 0 ? v : -outside[i]));
}

/** A letter's canvas is this many cells wide, and this many cells taller than the letter. */
export const WIDE = 1.4;
export const TALLER = 0.4;
/** How far from its outline a letter is measured, as a share of a cell. */
export const REACH = 0.16;
const FINE = 1.5; // drawn this much larger, so that ridges are smooth

/**
 * Letters as pictures. stamp(char, height) returns a canvas with a letter that fills its cell and is `height` tall, in
 * red: 0 a REACH outside the outline, half on it, full a REACH inside. stamp(char, height, room) returns the ground it
 * takes up when it stands, in blue: full inside, and less and less up to `room` pixels around it.
 */
export function stamps(cell, font) {
  const made = new Map();
  return (char, height, room = 0) => {
    const key = `${char} ${height} ${room}`;
    if (made.has(key)) return made.get(key);
    const fine = room ? 0.5 : FINE; // the ground has no edges to show
    const wide = room ? cell + 2 * room : WIDE * cell, high = height + (room ? 2 * room : TALLER * cell);
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(wide * fine), height: Math.ceil(high * fine) });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    // Tall letters start from a narrow cut and flat ones from a wide cut, so that both keep their stems.
    const tall = height > cell;
    context.font = font(tall ? "extra-condensed" : "extra-expanded", (height * fine) / 0.69);
    context.textAlign = "center";
    context.translate(canvas.width / 2, canvas.height / 2);
    context.scale(Math.min(tall ? 1 : 1.8, (0.94 * cell * fine) / context.measureText(char).width), 1);
    context.fillText(char, 0, (height * fine) / 2);

    const image = context.getImageData(0, 0, canvas.width, canvas.height), { data } = image;
    const far = depth(Float32Array.from({ length: data.length / 4 }, (_, i) => data[4 * i + 3] / 255), canvas.width);
    data.fill(0);
    far.forEach((deep, i) => {
      if (room) data[4 * i + 2] = 255 * (1 + deep / (room * fine));
      else data[4 * i] = 255 * (0.5 + deep / (2 * REACH * cell * fine));
      data[4 * i + 3] = 255;
    });
    context.putImageData(image, 0, 0);
    made.set(key, canvas);
    return canvas;
  };
}

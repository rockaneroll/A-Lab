// What the notes can be made to spell. A figure is a function that names the part
// of the shape in a cell of the page, 0, 1 or 2, or -1 where the staff stays empty.

/** Notes across one leg of a letter that is so many staves high: whole groups of four. */
const legs = (tall, { leg }) => 4 * Math.max(3, Math.round(tall * leg));

/** Notes the letter needs from side to side. */
export const span = (tall, gene) => legs(tall, gene) + 4 * (tall - 1);

/**
 * The letter, by one rule: every staff holds one group of four more than the staff
 * above it. The legs weigh the same and the whole is its own mirror image.
 */
export function letter({ columns, bands }, gene) {
  let tall = bands - 2;
  while (tall > 4 && span(tall, gene) > columns - 4) tall -= 2;
  const top = (bands - tall) / 2, wide = legs(tall, gene);
  const low = Math.round(tall * gene.bar), thick = Math.max(1, Math.round(tall * 0.13));
  return (c, r) => {
    const k = r - top, all = wide + 4 * k, x = c - (columns - all) / 2;
    if (k < 0 || k >= tall || x < 0 || x >= all) return -1;
    if (x < wide || x >= all - wide) return x < all / 2 ? 0 : 1;
    return k >= low && k < low + thick ? 2 : -1;
  };
}

/** Any shape given in pixels: a cell belongs to it when most of the cell does. The edge of the sheet stays clear. */
export function cells({ columns, bands, column, band }, shape) {
  return (c, r) => {
    if (c < 1 || c > columns - 4 || r < 1 || r > bands - 2) return -1;
    const found = [0, 0, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) {
      const part = shape((c + (i + 0.5) / 3) * column, (r + (j + 0.5) / 5) * band);
      if (part >= 0) found[part]++;
    }
    return found[0] + found[1] + found[2] < 8 ? -1 : found.indexOf(Math.max(...found));
  };
}

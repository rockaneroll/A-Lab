<p align="center"><a href="https://alab.anthonyai.online/"><img src="assets/readme/home.svg" width="100%" align="top" alt="A-Lab. A colossal letter A, folded out of parallel lines."></a><a href="https://alab.anthonyai.online/experiments/chladni/index.html"><img src="assets/readme/chladni.svg" width="50%" align="top" alt="Chladni. Sand gathered on the quiet lines of a ringing plate."></a><a href="https://alab.anthonyai.online/experiments/marble/index.html"><img src="assets/readme/marble.svg" width="50%" align="top" alt="Marble. Lines afloat on water, combed, with one drop of ink between them."></a><a href="https://alab.anthonyai.online/experiments/prism/index.html"><img src="assets/readme/prism.svg" width="50%" align="top" alt="Prism. Light folded over itself by one prism and laid straight again by another."></a><a href="https://alab.anthonyai.online/experiments/waveless/index.html"><img src="assets/readme/waveless.svg" width="50%" align="top" alt="Waveless. The words Let it go, raised out of the lines."></a></p>

**Small physical experiments you can touch, drawn live in the browser.**

Everything above is one sheet of parallel lines. Nothing is drawn on top of it: a piece is only where the lines bend, and how heavy they are there. Every page opens from the same straight lines and closes back into them, so walking through the lab looks like one drawing rearranging itself.

### [alab.anthonyai.online](https://alab.anthonyai.online/)

|  | What bends the lines | What you can do |
| :-- | :-- | :-- |
| **[Chladni](https://alab.anthonyai.online/experiments/chladni/index.html)** | A ringing plate. Sand settles where it is quiet and makes the lines heavy. | Change the pitch, sweep the sand away. |
| **[Marble](https://alab.anthonyai.online/experiments/marble/index.html)** | Water. The lines float on it like ink. | Drop, comb, draw, save the sheet as SVG. |
| **[Prism](https://alab.anthonyai.online/experiments/prism/index.html)** | Three pieces of glass, by Snell's law. | Move the glass, turn it, aim the light. |
| **[Waveless](https://alab.anthonyai.online/experiments/waveless/index.html)** | Twelve passages of Marcus Aurelius over breaks and bass. Every letter is lent, played and given back. | Tap or type a letter, drag to filter. Space pauses, F fills the screen. |

## Bend them yourself

A piece can be as small as one function. For every point on the page it answers two questions: how far do the lines move sideways here, and how heavy are they?

```glsl
vec2 field(vec2 p) {
  float near = max(0.4 - length(p - uHand), 0.0);
  return vec2(-1.3 * near, smoothstep(0.0, 0.1, near));
}
```

<img src="assets/readme/starter.svg" width="100%" alt="The lines swelling into a dome: what the function above draws.">

That is [`experiments/starter`](experiments/starter/main.js), a dome that follows your hand. To add a piece:

1. Copy `experiments/starter` to `experiments/your-piece`, then write its name and one sentence in `index.html`.
2. Write your own `field()` in `main.js`. Colour, sharpness, resizing and the opening are done for you.
3. Add a line to `src/site.js`. Every page now lists it.

To give it a form of its own on the home page, add a name to `GLYPHS` and a function to `form()` in `src/hub.glsl.js`.

## Make it your lab

1. Press **Use this template** on GitHub.
2. Edit `src/site.js`, and replace the name A-Lab in the HTML pages.
3. Choose three colours and one distance at the top of `src/style.css`. Everything follows them.
4. Delete `CNAME`, or put your own domain in it.
5. In **Settings > Pages**, deploy from the `main` branch, folder `/`.

## Inside

No dependencies, no build step, no models, textures or recordings. What you read is what runs.

```text
src/lines.js        the lines: one shader, one field() per piece
src/door.js         straight lines in, straight lines out
src/names.js        the list of names on every page
src/style.css       three blues and one distance
experiments/*/      one folder per piece, its physics in a file of its own
test/               the physics, the music and the links
```

```sh
python3 -m http.server 8000    # any static server will do
npm run check                  # Node 22 or newer, nothing to install
```

Home, Chladni and Waveless need WebGL2, and say so without it. Marble and Prism use 2D canvas. With reduced motion switched on, pages open at once and the forms stand still until you touch them.

## Licence

Code and drawings: [MIT](LICENSE). Typeface: Archivo, [SIL Open Font License](assets/fonts/OFL.txt). The passages in Waveless are from George Long's 1862 translation, in the public domain.

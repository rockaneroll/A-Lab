<p align="center"><a href="https://alab.anthonyai.online/"><img src="assets/readme/home.svg" width="100%" align="top" alt="A-Lab. A colossal letter A, written in small notes on a score."></a><a href="https://alab.anthonyai.online/experiments/chladni/index.html"><img src="assets/readme/chladni.svg" width="50%" align="top" alt="Chladni. Sand gathered on the quiet lines of a ringing plate."></a><a href="https://alab.anthonyai.online/experiments/marble/index.html"><img src="assets/readme/marble.svg" width="50%" align="top" alt="Marble. Lines afloat on water, combed, with one drop of ink between them."></a><a href="https://alab.anthonyai.online/experiments/prism/index.html"><img src="assets/readme/prism.svg" width="50%" align="top" alt="Prism. Light folded over itself by one prism and laid straight again by another."></a><a href="https://alab.anthonyai.online/experiments/waveless/index.html"><img src="assets/readme/waveless.svg" width="50%" align="top" alt="Waveless. The words Let it go in lines that sway, where four of the letters stand still."></a></p>

**Small physical experiments you can touch, drawn live in the browser.**

The home page is a score, and the score is a letter. It begins as empty staves. Press Listen, and the notes fall onto them with the first sound, from the foot of the letter up. While the music plays, a drum throws whole staves aside, a clap writes them another way, the bass lifts the melody, and a playhead runs along the staves. Press the A and move across it to play its notes. In silence all of them go home and the A stands still. Every visit writes another sheet, and its number, such as Garage 3F2A, is also its music: one of eight bands, in a key, at a pace, with chords and a tune that belong to that sheet. Point at a piece and the notes spell that piece instead.

The sheet can be written on. Draw on the A, and the notes under your hand are written another way and stay so; press a group you wrote to undo it. With the keyboard, the arrows move from group to group, and Enter writes. The address keeps what you wrote, so whoever opens the link finds your sheet and hears its band. **Take this sheet** hangs it on a wall as a poster, to save as a picture or to share as a link.

Each piece is one sheet of parallel lines. Nothing is drawn on top of it: a form is only where the lines bend, and how heavy they are there. Every piece opens from the same straight lines and closes back into them.

Going from the score to a piece, the staves bend into the lines of the piece, and on the way home they bend back. Between two pieces, and wherever the window is too narrow to lay them side by side, a bar line runs across and the next page stands behind it.

Beside it stands its instrument panel. What the piece is set to, and what it measures, is written in notes on staves, like the home page. Below the panel the piece says how it works, and leads on to the next one, while its window stays in view.

### [alab.anthonyai.online](https://alab.anthonyai.online/)

|  | What bends the lines | What you can do |
| :-- | :-- | :-- |
| **[Chladni](https://alab.anthonyai.online/experiments/chladni/index.html)** | A ringing plate. Sand settles where it is quiet and makes the lines heavy. | Change the pitch, sweep the sand away, sound the plate's own note. |
| **[Marble](https://alab.anthonyai.online/experiments/marble/index.html)** | Water. The lines float on it like ink, and every kick pulls the comb. | Drop, comb, draw, save the sheet as SVG. |
| **[Prism](https://alab.anthonyai.online/experiments/prism/index.html)** | Three pieces of glass, by Snell's law. Every snare knocks the light aside. | Move the glass, turn it, aim the light. The light aims the band too: from the left only its high notes are left, from the right its low ones. |
| **[Waveless](https://alab.anthonyai.online/experiments/waveless/index.html)** | Twelve passages of Marcus Aurelius, played by eight bands. Drums run down the lines as waves, and a letter stands still while its note is played. | Pick a band: deep, acid, dub, jungle, garage, electro, techno or ambient. Hold or type a letter, drag to filter. Space pauses. |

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

1. Copy `experiments/starter` to `experiments/your-piece`, then write its name, one sentence, the rows of its panel and a note on how it works in `index.html`.
2. Write your own `field()` in `main.js`. Colour, sharpness, resizing and the opening are done for you.
3. Do the same in `preview.js`, the small window on the home page, which runs by itself.
4. Add a line to `src/site.js`, and every page lists it. Add it to the plain list in `index.html` and to `sitemap.xml` as well, for whoever comes without scripts. `npm run check` says what is missing.

To let the notes spell it as well, give the preview a `shape()`: for any point of the sheet, is it inside the figure or not? [Chladni's](experiments/chladni/preview.js) is a few lines long.

## Make it your lab

1. Press **Use this template** on GitHub.
2. Edit `src/site.js`, and replace the name A-Lab, the author and the address in the HTML pages, in `sitemap.xml` and in `robots.txt`. The pictures that shared links show are in `assets/cards`.
3. Choose the four blues and the few distances at the top of `src/style.css`. Everything follows them.
4. Rewrite `letter()` in `src/home/figures.js` if your lab does not start with an A, and set how far one visit may differ from the next: the letter in `src/home/gene.js`, the music in `experiments/waveless/takes.js`. The bands themselves are in `experiments/waveless/mixes.js`.
5. Delete `CNAME`, or put your own domain in it.
6. In **Settings > Pages**, deploy from the `main` branch, folder `/`.

## Inside

No dependencies, no build step, no models, textures or recordings. What you read is what runs.

```text
src/home/           the letter, its notes, the hand that writes on them, and the poster
src/lines.js        the lines: one shader, one field() per piece
src/door.js         straight lines in, straight lines out
src/names.js        the list of names on every piece, and the way on to the next
src/style.css       the colours, the distances and the type
src/panel.css       the page of a piece: title, window, instrument panel, notes
src/staff.js        notes on the staves of a panel
src/listen.js       what starts and stops the music
src/walk.js         from page to page without a break in the music
src/turn.js         how one page takes the place of another
404.html            the page for addresses that lead nowhere
experiments/*/      one folder per piece: its page, its preview, its physics
test/               the letter, the physics, the music and the links
```

```sh
python3 -m http.server 8000    # any static server will do
npm run check                  # Node 22 or newer, nothing to install
```

The music comes from `experiments/waveless`, synthesised as you listen. It starts with the page where the browser allows that, and with your first press where it does not. From then on it plays without a break, from page to page and behind other tabs, until Stop, or Space. With the lab open in two tabs, the one that began last is heard.

Home, Chladni and Waveless need WebGL2, and say so without it. Marble and Prism use 2D canvas. With reduced motion switched on, pages open and change at once, the letter keeps its place, and the forms stand still until you touch them.

## Licence

Code and drawings: [MIT](LICENSE). Typeface: Archivo, [SIL Open Font License](assets/fonts/OFL.txt). The passages in Waveless are from George Long's 1862 translation, in the public domain.

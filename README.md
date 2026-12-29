# A-Lab

Small physical experiments you can touch, drawn live in the browser. Open it at **https://alab.anthonyai.online/**

The whole lab is one family of parallel lines on Duke blue. Nothing is drawn on top of them: a form is only where the lines bend and how heavy they are. Every page begins and ends as the same straight lines, so walking from one to the next looks like the lines rearranging themselves.

- **Home:** a colossal A, folded out of the page. Point at a name and the lines turn into that piece.
- **Chladni:** sand on a ringing plate. The plate bends the lines, the sand makes them heavy. Change the pitch and the figure redraws itself.
- **Marble:** the lines float on water. Drop ink between them, comb them, draw through them, save the sheet as SVG.
- **Prism:** the lines are light, and three pieces of glass bend them by Snell's law. Move and turn the glass, or aim the light.
- **Waveless:** the Meditations of Marcus Aurelius on a house beat. The letters of twelve passages are lent, played and given back. Tap or type a letter to play it, drag or use the arrow keys to filter, Space to pause, F for full screen.

Everything is drawn by code: no 3D models, textures, recordings, dependencies or build step.

## Make it yours

1. Press **Use this template** on GitHub.
2. Edit `src/site.js`: the source link and the list of experiments. Replace the name A-Lab in the HTML pages. The colours and the distance between the lines are at the top of `src/style.css`.
3. Delete `CNAME`, or put your own domain in it.
4. In **Settings > Pages**, deploy from the `main` branch, folder `/`.

## Run it

Any static server works:

```sh
python3 -m http.server 8000
```

## Add an experiment

1. Copy `experiments/starter` to `experiments/your-piece` and write its name and one sentence in `index.html`.
2. In `main.js`, write `field()`: a few lines of GLSL that say, for every point, how far the lines move sideways and how heavy they are. Everything else is done for you.
3. Add a line for it in `src/site.js`. The folder name is the `slug`.

Every page then lists it. To give it its own form on the home page, add a name to `GLYPHS` and a matching function to `form()` in `src/hub.glsl.js`.

## Check it

Needs Node 22 or newer. Nothing to install.

```sh
npm run check
```

It tests the physics and the music, that every script parses, that every experiment is listed, that links work from a subfolder and that pages load nothing from other servers.

## Browser support

The home page, Chladni and Waveless need WebGL2, and say so without it. Marble and Prism use 2D canvas. With reduced motion switched on, pages open at once, the forms stand still until you touch them, and Waveless stops pulsing.

## Licence

Code: [MIT](LICENSE). The Archivo typeface: [SIL Open Font License](assets/fonts/OFL.txt). The passages in Waveless are from George Long's 1862 translation, which is in the public domain.

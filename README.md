# A-Lab

[中文](README.zh-CN.md)

Small physical experiments you can touch, drawn live in the browser. Open it at **https://rockaneroll.github.io/A-Lab/**

- **Home:** a puddle of ferrofluid. Your pointer is the magnet.
- **Chladni:** pigment on a ringing steel plate. Change the pitch and the figure redraws itself.
- **Marble:** ink on water. Drop it, comb it, save the sheet as SVG.
- **Prism:** one white beam and three pieces of glass, bent by Snell's law.
- **Waveless:** the Meditations of Marcus Aurelius on a house beat. The letters of twelve passages are lent, played and given back. Tap or type a letter to play it, drag or use the arrow keys to filter, Space to pause, F for full screen.

Everything is drawn by code: no 3D models, textures, recordings, dependencies or build step.

## Make it yours

1. Press **Use this template** on GitHub.
2. Edit `src/site.js`: the source link and the list of experiments. Replace the name A-Lab in the HTML pages.
3. In **Settings > Pages**, deploy from the `main` branch, folder `/`.

## Run it

Any static server works:

```sh
python3 -m http.server 8000
```

## Add an experiment

1. Copy `experiments/starter` to `experiments/your-piece`. Write its name and one sentence in `index.html`, and draw in `main.js`.
2. Add a line for it in `src/site.js`. The folder name is the `slug`.

The home page picks it up. To give it its own fluid shape, add a name to `GLYPHS` and a matching outline to `glyph()` in `src/hub.glsl.js`.

## Check it

Needs Node 22 or newer. Nothing to install.

```sh
npm run check
```

It tests the physics and the music, that every script parses, that every experiment is listed, that links work from a subfolder and that pages load nothing from other servers.

## Browser support

The home page needs WebGL2 and shows a plain letter without it. The other pages use 2D canvas. With reduced motion switched on, the home, Marble and Prism pages keep still until you touch them, and Waveless stops pulsing.

## Licence

Code: [MIT](LICENSE). The Archivo typeface: [SIL Open Font License](assets/fonts/OFL.txt). The passages in Waveless are from George Long's 1862 translation, which is in the public domain.

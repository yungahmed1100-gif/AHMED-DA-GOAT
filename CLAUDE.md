# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Portfolio of Ahmed: a lit-wall hero with a 3D figure of them, then their projects. Vite, React 19, TypeScript, Tailwind 4 and Motion. The wall is raw WebGL 1, with no 3D library.

## Commands

```bash
npm run dev
npm run build                  # tsc --noEmit, then vite build
npm test                       # unit tests, Node's own runner
node --test src/components/hero/wall/fixtures.test.ts   # one test file
npm run build && npm run verify                         # browser checks on dist/, screenshots in verify-output/
npm run verify -- --url http://localhost:5173           # same checks against the dev server
```

`verify` needs Chrome or Edge installed. There is no linter.

## Architecture

- **Content is separate from components.** `site.config.ts`, `projects.config.ts`, `profile.config.ts` and `about.config.ts` in `src/config/` hold all text and links. Colours and fonts are tokens in `@theme` in `src/index.css`. Animation timing comes from `src/motion.tokens.ts`.
- **The hero is two halves.** `Hero.tsx` and `FixturePanel.tsx` are ordinary React. `wall/lightWall.ts` is an imperative controller that owns power states, dragging, layout and the frame loop; React only calls `setFixture`, `setDimmer`, `reset` and `destroy`.
- **One coordinate system.** Everything in `wall/` is in CSS pixels relative to the section, y down, with the plaster at z = 0. `renderer.ts` converts to device pixels.
- **The headline stands in front of the figure.** `present` copies the wall, then the figure, then `LETTERS_FRAGMENT` lifts the lit letters off the wall again and lays them on top with a soft shadow. `placeFigure` sets the figure from the end of the longest phrase, so a longer phrase or a larger font moves and shrinks it.
- **Views are drawn nearest first.** Each view gets a depth pass before its colour, because views are added together and a spot drawn twice would glow.
- **The heavy pass is cached.** `drawWall` and `drawFigure` run only when something changed. Every frame just copies both and draws the dust. Call `invalidate()` after any change that affects light.
- **The headline is real text.** Every phrase lies in the `h1`, transparent and on the same spot. `glyphMask.ts` measures each character with a Range and the shader draws it in the same place, so font changes belong in CSS only. The mask covers only the headline: red is the shape, green marks letters that are still resolving.
- **Decoding.** `scramble/scramble.ts` is the pure engine, for the headline (`wall/headline.ts`), the menu (`ScrambleLink.tsx`) and everything written in About (`Decode.tsx`, which keeps every letter in a cell of its measured width so lines never rebreak). Time reaches the headline only through the frame loop, so whatever stops the loop also pauses the phrases. Phrases are in `site.config.ts`, two lines each.
- **`canvas.dataset`** (`headline`, `lights`, `figure`, `views`, `face`, `wallDraws`) tells `tools/verify.mjs` when the scene has settled. Keep it in step with the controller.

- **Sections lie on each other.** `.sheet` and `.sheet-lap` in `index.css` overlap them by `--sheet-radius`, so every section needs that much extra padding at the bottom. The hero pins inside `.hero-track` and sinks with `sinkLook` from `stack.ts`.
- **Shared pieces** in `index.css`: `.pill`, `.link`, `.title-1`, `.title-2`. Things that ease in use `Reveal.tsx`. `SmoothScroll.tsx` loads Lenis for stepped mouse wheels only.
- **About** (`src/config/about.config.ts`) makes claims about Ahmed. Each one comes from their own notes or a project's test record, so check the source before changing a number. `about/compound.ts` is the curve; `Curve.tsx` pins and draws it.
- **Client quotes** in `profile.config.ts` are word for word as each client approved them. Never reword one.
- **Fonts** are in `public/fonts/`, made by `tools/fonts.py`. There is one typeface, League Gothic: Sign (narrow, titles) and Label (wider, everything else). Running text uses `text-note`, `text-body` and `text-lead`, which are large because the letters are narrow. The fallback faces in `index.css` carry numbers that script prints.
- **Films of websites** are shot frame by frame by `tools/film.mjs`, from the list in `assets-source/projects/films.json`. Give a project `film: true` and add `<id>.mp4` and `<id>-poster.webp`.
- **The project cards pile up.** `stack.ts` holds the numbers and the media query that decides whether cards pin; `.stack-item` in `index.css` does the pinning. The `li` carries the `id` because it does not stick, so links still land. `LightBars.tsx` is plain CSS and shares one texture, made by `tools/plaster.py`.

## Constraints

- GLSL ES 1.0 indexes uniform arrays only by constants or loop indices. Pass fixture vectors into functions as arguments.
- The visible tube uses `tube` (colour × level), never `wash` (which includes power), or the image clips to white.
- Bars must not cross the copy at any size, and the copy must stay readable with every light on. `fixtures.test.ts` and `verify` check this.
- Without WebGL the hero falls back to `.still-wall` in `index.css`.

## Figure

The figure is pre-rendered, because a quarter of a million hairs cannot run live. `public/figure/` holds 15 head poses: 5 across by 3 up and down, numbered in the order of `VIEWS` in `wall/pose.ts`. Each has three files:

- `color-NN.webp`: the figure under even light, with its outline.
- `light-NN.webp`: six grey tiles, one per light direction. `FIGURE_FRAGMENT` mixes them to match the bars, so the lights still work when dragged.
- `depth-NN.bin`: a grid of distances. `FIGURE_VERTEX` uses it to bend a rendered pose into any pose near it, so the head moves smoothly between the 15.

`wall/pose.ts` decides where the head looks and which poses to mix. `wall/shape.ts` is the geometry: the neck, the pivot and the camera. It repeats `tools/figure/headpose.py` and the camera in `headturn.py`, so change them together. The front loads first; the rest load only with a mouse and without reduced motion.

To rebuild, run `tools/figure/headturn.py` in Blender on the suit `.blend` in `assets-source/me/model-v7/` (about an hour), then `tools/figure/pack.py`. The usage line is at the top of each.

## Assets

`assets-source/` holds originals and is not in git, because the repository is public. `assets-source/projects/PROJECTS.md` catalogues every project. Put only web-ready files in `public/`. Show only projects that have something presentable to look at.

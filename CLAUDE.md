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

- **Content is separate from components.** `src/config/site.config.ts` and `src/config/projects.config.ts` hold all text and links. Colours and fonts are tokens in `@theme` in `src/index.css`. Animation timing comes from `src/motion.tokens.ts`.
- **The hero is two halves.** `Hero.tsx` and `FixturePanel.tsx` are ordinary React. `wall/lightWall.ts` is an imperative controller that owns power states, dragging, layout and the frame loop; React only calls `setFixture`, `setDimmer`, `reset` and `destroy`.
- **One coordinate system.** Everything in `wall/` is in CSS pixels relative to the section, y down, with the plaster at z = 0. `renderer.ts` converts to device pixels.
- **The heavy pass is cached.** `drawWall` and `drawFigure` run only when something changed. Every frame just copies both and draws the dust. Call `invalidate()` after any change that affects light.
- **The headline is real text.** The `h1` is transparent and selectable. `glyphMask.ts` measures each character with a Range and the shader draws it in the same place, so font changes belong in CSS only.
- **`canvas.dataset`** (`lights`, `figure`, `wallDraws`) tells `tools/verify.mjs` when the scene has settled. Keep it in step with the controller.

## Constraints

- GLSL ES 1.0 indexes uniform arrays only by constants or loop indices. Pass fixture vectors into functions as arguments.
- The visible tube uses `tube` (colour × level), never `wash` (which includes power), or the image clips to white.
- Bars must not cross the copy at any size, and the copy must stay readable with every light on. `fixtures.test.ts` and `verify` check this.
- Without WebGL the hero falls back to `.still-wall` in `index.css`.

## Figure

`public/figure/` holds the mesh (`figure.bin`, format described in `wall/figure.ts`), its colour and its relief map. They are built from one front photo by the scripts in `tools/figure/`, in this order: `cut.swift`, `prep.py`, `crops.py`, `depth.swift`, `merge.py`, `mesh.py`, then `back.py` and `blender_figure.py` for the closed `.blend` and `.glb`. Only the front is real data, so keep the turn small (`MAX_YAW`).

## Assets

`assets-source/` holds originals and is not in git, because the repository is public. `assets-source/projects/PROJECTS.md` catalogues every project. Put only web-ready files in `public/`. Show only projects that have something presentable to look at.

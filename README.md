# Reversi++ Map Editor

A browser-based map editor for Reversi++ game maps. Paint tiles, configure game settings, define player spawns, and export a ready-to-use `.map` file — no backend required.

## Features

- **Paint tool** — click and drag to paint individual cells
- **Fill rect tool** — drag a rectangle to flood-fill an area with the active brush
- **Tile palette** — special tiles (empty, hole, bonus, choice, inversion, expansion) plus one color per player (up to 8)
- **Coordinate labels** — row and column indices on all four sides of the grid
- **Transitions** — add, edit, and remove warp transitions (`x y d <-> x y d`) that connect two map edges
- **Import / Export** — load an existing `.map` file or download the current map

## Map format

```
<players>
<override_stones>
<bomb_radius> <default_bombs>
<rows> <cols>
<grid rows, space-separated tokens>
[x1 y1 d1 <-> x2 y2 d2 ...]
```

Tile tokens: `0` empty · `-` hole · `b` bonus · `c` choice · `i` inversion · `x` expansion · `1`–`8` player spawn

Directions are 0–7 starting at North and going clockwise (N NE E SE S SW W NW).

## Getting started

```bash
npm install
npm run dev
```

Then open `http://localhost:5173`.

## Build

```bash
npm run build   # outputs to dist/
npm run preview # serve the production build locally
```

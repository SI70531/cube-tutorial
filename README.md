# CFOP Cube Tutorial

An interactive 3D tutorial for the CFOP (Fridrich) method: **every F2L, OLL and PLL algorithm** plus the cross, each playable on a real 3D cube you can drag, pause, rewind and step through.

**Live site:** https://si70531.github.io/cube-tutorial/

## What is inside

| Step | Cases | Notes |
| --- | --- | --- |
| Cross | 11 | Every situation for placing the last cross edge (white on top view) |
| F2L | 41 | All cases for the front-right slot, grouped by piece position |
| OLL | 57 | Grouped by shape (dot, square, fish, ...), 2-look cases tagged |
| PLL | 21 | Grouped by permutation type, 2-look cases tagged |

- Bilingual interface (Traditional Chinese + English, switchable), light/dark/auto theme.
- Search by number, name, group or moves; filter by group, learned state and 2-look.
- Mark cases as learned; progress is kept in the browser (`localStorage`).
- OLL and PLL pages also draw the classic top-view diagram.
- No build step, no framework: plain ES modules plus a small three.js bundle in `vendor/`.

## How correctness is ensured

The site ships its own cube simulator (`js/cube-core.js`, shared by the browser and Node). `npm run verify` (or `node tools/verify.mjs`) checks every algorithm:

- **F2L**: the algorithm never disturbs the cross or the other three pairs, solves the pair, and the 41 cases are exactly the 41 distinct pair situations (checked against an enumeration of all 149 non-solved placements).
- **OLL**: only the last layer changes, and all 57 orientation patterns are distinct (up to U turns).
- **PLL**: the first two layers and the top orientation are preserved, and each algorithm has the expected permutation type (modulo AUF).
- **Cross**: the cross is completed and the other cross edges are untouched.

The F2L and cross algorithms were found by exhaustive bidirectional search (`tools/f2l-search.mjs`, `tools/cross-search.mjs`) preferring short, `R U`-heavy solutions. They are valid and short, but they are not the only solutions; many cubers use different ones. F2L numbering is this site's own.

## Project layout

```
index.html            page shell
css/style.css         styling (cube-mat palette, giant move letter)
js/cube-core.js       cube model + move parser (no rendering)
js/cube3d.js          three.js renderer, move animation, colour modes
js/data.js            groups, labels and descriptions
js/algs-*.js          the algorithms (cross, F2L, OLL/PLL)
js/app.js             pages, search, thumbnails, 3D player
vendor/three.min.js   minimal three.js bundle (MIT, see THREE-LICENSE.txt)
tools/                verification and search scripts (Node)
```

## Run locally

```sh
python3 -m http.server 8000   # then open http://localhost:8000
npm run verify                # machine-check every algorithm
```

## Notation

`U D F B R L` faces, `'` counter-clockwise, `2` half turn, `r l u d f b` wide turns, `M E S` slices, `x y z` cube rotations. Colour scheme: yellow up, green front, orange right, red left, blue back, white down.

## License

MIT. three.js is MIT licensed (see `vendor/THREE-LICENSE.txt`).

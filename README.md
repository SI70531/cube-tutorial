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
- **CFOP solver on the start page**: scramble the 3D cube, press "Solve (CFOP)", and watch Cross, four F2L pairs, OLL and PLL played step by step (play, pause, step, step back, jump to any move). Every F2L/OLL/PLL step links to its case page.
- No build step, no framework: plain ES modules plus a small three.js bundle in `vendor/`.

## How correctness is ensured

The site ships its own cube simulator (`js/cube-core.js`, shared by the browser and Node). `npm run verify` (or `node tools/verify.mjs`) checks every algorithm:

- **F2L**: the algorithm never disturbs the cross or the other three pairs, solves the pair, and the 41 cases are exactly the 41 distinct pair situations (checked against an enumeration of all 149 non-solved placements).
- **OLL**: only the last layer changes, and all 57 orientation patterns are distinct (up to U turns).
- **PLL**: the first two layers and the top orientation are preserved, and each algorithm has the expected permutation type (modulo AUF).
- **Cross**: the cross is completed and the other cross edges are untouched.

The F2L and cross algorithms were found by exhaustive bidirectional search (`tools/f2l-search.mjs`, `tools/cross-search.mjs`) preferring short, `R U`-heavy solutions. They are valid and short, but they are not the only solutions; many cubers use different ones. F2L numbering is this site's own.

## The solver

`js/solver.js` solves any scrambled cube using only the algorithms the site lists:

- **Cross**: optimal cross from an exact distance table (all 4 bottom edges), preferring `R`/`U` moves among equally short solutions.
- **F2L**: for each unsolved slot it tries short set-up moves plus one of the 41 cases (with U adjustments, turned to that slot) and takes the shortest total; it repeats this four times.
- **OLL / PLL**: looks up the last-layer pattern in the 57 / 21 cases, trying every U adjustment before (and after, for PLL).

`node tools/solve-test.mjs 6000` scrambles thousands of cubes (including whole-cube turns and slice moves) and checks that every solve ends solved. Typical solutions are about 57 moves, and a solve takes well under 0.1 s.

## Project layout

```
index.html            page shell
css/style.css         styling (cube-mat palette, giant move letter)
js/cube-core.js       cube model + move parser (no rendering)
js/cube3d.js          three.js renderer, move animation, colour modes
js/data.js            groups, labels and descriptions
js/algs-*.js          the algorithms (cross, F2L, OLL/PLL)
js/solver.js          CFOP solver (cross, F2L, OLL, PLL)
js/app.js             pages, search, thumbnails, 3D player, solve player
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


## Credits

F2L, OLL and PLL algorithms (first algorithm listed per case) come from [1hrbld.tw](https://1hrbld.tw). Grip and fingertrick hints (`js/fingers.js`) follow the common home-grip approach described by Speedsolving wiki, Ruwix and Cubelelo.

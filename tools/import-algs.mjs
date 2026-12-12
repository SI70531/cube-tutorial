// Import the algorithm lists of https://1hrbld.tw (F2L / OLL / PLL category pages) into js/algs-*.js.
// Run: node tools/import-algs.mjs   (the lists below were copied from the three category pages)
import fs from 'node:fs';
import { Cube, caseCube, derot, parseAlg } from '../js/cube-core.js';
import { OLL as OLD_OLL } from '../js/algs-oll-pll.js';
import { sig } from './oll-sig.mjs';

const OLL_SRC = `R U2 R2 F R F' U2 R' F R F'
F R U R' U' S R U R' U' Fw'
Fw R U R' U' Fw' U' F R U R' U' F'
Fw R U R' U' Fw' U F R U R' U' F'
Rw' U2 R U R' U Rw
Rw U2 R' U' R U' Rw'
Rw U R' U R U2 Rw'
Rw' U' R U' R' U2 Rw
R U R' U' R' F R2 U R' U' F'
R U R' U R' F R F' R U2 R'
Rw' R2 U R' U R U2 R' U M'
Lw L2 U' L U' L' U2 L U' M'
F U R U' R2 F' R U R U' R'
R' F R U R' F' R y' R U' R'
Rw' U' Rw R' U' R U Rw' U Rw
Rw U Rw' R U R' U' Rw U' Rw'
R U R' U R' F R F' U2 R' F R F'
R U2 R2 F R F' U2 M' U R U' Rw'
M U R U R' U' M' R' F R F'
Rw U R' U' M2 U R U' R' U' M'
R U2 R' U' R U R' U' R U' R'
R U2 R2 U' R2 U' R2 U2 R
R2 D' R U2 R' D R U2 R
R' U' R' D' R U R' D R2
R U2 R D R' U2 R D' R2
R' U' R U' R' U2 R
L U L' U L U2 L'
Rw U R' U' M U R U' R'
R U R' U' R U' R' F' U' F R U R'
F R' F R2 U' R' U' R U R' F2
R' U' F U R U' R' F' R
R U2 R' U' F' U F R U' R'
R U R' U' R' F R F'
R U R2 U' R' F R U R U' F'
R U2 R2 F R F' R U2 R'
L' U' L U' L' U L U L F' L' F
F R U' R' U' R U R' F'
R U R' U R U' R' U' R' F R F'
R U R' F' U' F U R U2 R'
R' F R U R' U' F' U R
R U R' U R U2 R' F R U R' U' F'
R' U' R U' R' U2 R F R U R' U' F'
R' U' F' U F R
Fw R U R' U' Fw'
F R U R' U' F'
R' U' R' F R F' U R
F' L' U' L U L' U' L U F
F R U R' U' R U R' U' F'
Rw U' Rw2 U Rw2 U Rw2 U' Rw
Rw' U Rw2 U' Rw2 U' Rw2 U Rw'
F U R U' R' U R U' R' F'
R' F' U' F U' R U R' U R
Rw' U' R U' R' U R U' R' U2 Rw
Rw U R' U R U' R' U R U2 Rw'
R' F R U R U' R2 F' R2 U' R' U R U R'
Rw U Rw' U R U' R' U R U' R' Rw U' Rw'
R U R' U' M' U R U' Rw'`.split('\n');
const F2L_SRC = `U R U' R'
y U' L' U L
y L' U' L
R U R'
U' R U R' U2 R U' R'
y U L' U' L U2 L' U L
U' R U2 R' U2 R U' R'
y U L' U2 L U2 L' U L
U' R U' R' U y L' U' L
U' R U R' U R U R'
y' R U2 R2 U' R2 U' R'
R U' R' U R U' R' U2 R U' R'
y' U R' U R U' R' U' R
U' R U' R' U R U R'
R U R' U2 R U' R' U R U' R'
R U' R' U2 y' R' U' R
R U2 R' U' R U R'
y L' U2 L U L' U' L
U R U2 R' U R U' R'
y U' L' U2 L U' L' U L
U2 R U R' U R U' R'
r U' r' U2 r U r'
U R U' R' U' R U' R' U R U' R'
y U' L' U L U L' U L U' L' U L
U' R' F R F' R U R'
U R U' R' y U' L' U L
R U' R' U R U' R'
y L' U L U' L' U L
y L' U' L U L' U' L
R U R' U' R U R'
U' R' F R F' R U' R'
R U R' U' R U R' U' R U R'
U' R U' R' U2 R U' R'
U R U R' U2 R U R'
U' R U R' U y L' U' L
y U L' U' L U' y' R U R'
R' F R F' R U' R' U R U' R' U2 R U' R'
R U' R' U' R U R' U2 R U' R'
R U' R' U R U2 R' U R U' R'
R U' R' U' R U' R' U y' R' U' R
R U' R' U2 y' R' U' R U' R' U R`.split('\n');
const PLL_SRC = {
  Aa: "x R' U R' D2 R U' R' D2 R2", Ab: "x R2 D2 R U R' D2 R U' R", E: "x' R U' R' D R U R' D' R U R' D R U' R' D' x",
  F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", Ga: "R2 U R' U R' U' R U' R2 U' D R' U R U D'", Gb: "R' U' R U D' R2 U R' U R U' R U' R2 U' D",
  Gc: "R2 F2 R U2 R U2 R' F R U R' U' R' F R2", Gd: "R U R' U' D R2 U' R U' R' U R' U R2 U D'", H: "M2 U M2 U2 M2 U M2",
  Ja: "L' U2 L U L' U2 R U' L U R'", Jb: "R U R' F' R U R' U' R' F R2 U' R' U'",
  Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'", Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
  Ra: "R U' R' U' R U R D R' U' R D' R' U2 R' U'", Rb: "R' U2 R' D' R U' R' D R U R U' R' U' R U'",
  T: "R U R' U' R' F R2 U' R' U' R U R' F'", Ua: "M2 U M U2 M' U M2", Ub: "M2 U' M U2 M' U' M2",
  V: "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2", Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Z: "M2 U M2 U M' U2 M2 U2 M'",
};
const norm = (s) => s.trim().replace(/([RLUDFB])w/g, (m, f) => f.toLowerCase());
const test = (name, ok, msg) => { if (!ok) { console.log('PROBLEM', name, msg); process.exitCode = 1; } };

// every list entry must parse, and removing whole-cube turns must not change what it does
const flat = (c) => [...c.facelets()].sort().map((e) => e.join('=')).join(';');
const checkDerot = (name, a) => {
  try { parseAlg(a); } catch (e) { test(name, false, e.message); return; }
  test(name, flat(new Cube().apply(a).normalize()) === flat(new Cube().apply(derot(a)).normalize()), 'derot changes the effect');
};

/* ---------------- OLL */
const oll = OLL_SRC.map(norm); test('OLL', oll.length === 57, 'count ' + oll.length);
let same = 0; const order = (s) => { let b = s, c = s; for (let i = 0; i < 3; i++) { c = c.slice(2) + c.slice(0, 2); if (c < b) b = c; } return b; };
oll.forEach((a, i) => { checkDerot('OLL ' + (i + 1), a); if (order(sig(a)) === order(sig(OLD_OLL[i + 1]))) same++; });
console.log('OLL: ' + same + '/57 have the same pattern as the previous numbering');

/* ---------------- F2L: classify each case from its state, keep the source numbering */
const L = (p) => (p[1] === 1 ? 'U' : p[1] === -1 ? 'D' : '') + (p[2] === 1 ? 'F' : p[2] === -1 ? 'B' : '') + (p[0] === 1 ? 'R' : p[0] === -1 ? 'L' : '');
const faceOf = (n) => (n[1] === 1 ? 'U' : n[1] === -1 ? 'D' : n[2] === 1 ? 'F' : n[2] === -1 ? 'B' : n[0] === 1 ? 'R' : 'L');
const f2l = F2L_SRC.map(norm); test('F2L', f2l.length === 41, 'count ' + f2l.length);
const rows = f2l.map((alg, i) => {
  checkDerot('F2L ' + (i + 1), alg);
  const c = caseCube(alg);
  const corner = c.cubies.find((q) => q.home.join() === '1,-1,1'), edge = c.cubies.find((q) => q.home.join() === '1,0,1');
  const wN = c.stickerNormal(corner, corner.stickers.find((s) => s.c === 'D'));
  const [x, y, z] = corner.pos; const ax = wN[0] ? 0 : wN[1] ? 1 : 2; const second = x * y * z > 0 ? 0 : 2;
  const twist = ax === 1 ? 0 : ax === second ? 1 : 2;
  const fN = c.stickerNormal(edge, edge.stickers.find((s) => s.c === 'F'));
  const cPos = L(corner.pos), ePos = L(edge.pos); const cIn = cPos === 'DFR', eIn = ePos === 'FR';
  const group = !cIn && !eIn ? 'top' + twist : !cIn && eIn ? 'edgeSlot' : cIn && !eIn ? 'cornerSlot' : 'both';
  return { n: i + 1, group, alg, corner: cPos, white: faceOf(wN), edge: ePos, front: faceOf(fN) };
});
const counts = {}; rows.forEach((r) => { counts[r.group] = (counts[r.group] || 0) + 1; }); console.log('F2L groups', JSON.stringify(counts));
const CREDIT = '// Algorithms: https://1hrbld.tw (F2L / OLL / PLL algorithm database). Imported by tools/import-algs.mjs and machine-checked by tools/verify.mjs.\n';
fs.writeFileSync('js/algs-f2l.js', `// 41 F2L cases for the front-right slot, numbered F01-F41 like the source.\n${CREDIT}export const F2L = [\n${rows.map((r) => `  { n: ${r.n}, group: '${r.group}', alg: ${JSON.stringify(r.alg)}, corner: '${r.corner}', white: '${r.white}', edge: '${r.edge}', front: '${r.front}' },`).join('\n')}\n];\n`);

/* ---------------- write OLL + PLL */
const names = Object.keys(PLL_SRC); test('PLL', names.length === 21, 'count');
for (const n of names) checkDerot('PLL ' + n, norm(PLL_SRC[n]));
const q = (a) => JSON.stringify(a);
fs.writeFileSync('js/algs-oll-pll.js', `// OLL (57) and PLL (21) algorithms, numbered and named like the source.\n${CREDIT}export const OLL = {\n${oll.map((a, i) => `  ${i + 1}: ${q(a)},`).join('\n')}\n};\nexport const PLL = {\n${names.map((n) => `  ${n}: ${q(norm(PLL_SRC[n]))},`).join('\n')}\n};\n`);
console.log('written');

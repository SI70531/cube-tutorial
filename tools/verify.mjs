// Machine-check every algorithm shipped in js/algs-*.js. Run: node tools/verify.mjs
import { Cube, caseCube, derot } from '../js/cube-core.js';
import { F2L } from '../js/algs-f2l.js';
import { CROSS } from '../js/algs-cross.js';
import { invertAlg } from '../js/cube-core.js';
import { OLL, PLL } from '../js/algs-oll-pll.js';
import { trackedState2, hashState, buildCase, CORNER_SLOT, EDGE_SLOT, U_CORNERS, U_EDGES } from './f2l-lib.mjs';
import { sig } from './oll-sig.mjs';
let bad = 0; const fail = (m) => { console.log('FAIL', m); bad++; };
const solved = new Cube().facelets();
const bottomTwoOk = (cube, skipHomes = []) => { // every bottom-two-layer cubie (except skipHomes) sits solved
  const f = cube.facelets();
  for (const [k, v] of solved) { const [p] = k.split('|'); const [x, y, z] = p.split(',').map(Number); if (y > 0) continue;
    const q = new Cube().cubies.find((c) => c.home.join() === p); if (skipHomes.includes(p)) continue; if (f.get(k) !== v) return false; }
  return true; };
const topUp = (c) => { for (const [k, v] of c.facelets()) if (k.endsWith('|0,1,0') && k.split('|')[0].split(',')[1] === '1' && v !== 'U') return false; return true; };

// ---- F2L
const classKey = (cube) => Math.min(...[0, 1, 2, 3].map((k) => hashState(trackedState2(new Cube().apply(''), 0) && trackedState2(cube.clone().apply('U '.repeat(k))))));
const got = new Set();
for (const c of F2L) {
  const cc = caseCube(c.alg);
  if (!bottomTwoOk(cc, ['1,-1,1', '1,0,1'])) fail('F2L ' + c.n + ': alg disturbs cross or another pair');
  const full = cc.clone().apply(c.alg).normalize(); if (!bottomTwoOk(full)) fail('F2L ' + c.n + ': pair not solved by alg');
  const pair = cc.cubies.filter((q) => ['1,-1,1', '1,0,1'].includes(q.home.join())); if (pair.every((q) => q.pos.join() === q.home.join() && q.rot.join() === '1,0,0,0,1,0,0,0,1')) fail('F2L ' + c.n + ': case already solved');
  got.add(classKey(cc));
}
const expect = new Set(); const goal = hashState(trackedState2(new Cube()));
const cs = []; for (let o = 0; o < 3; o++) cs.push([CORNER_SLOT, o]); for (const p of U_CORNERS) for (let o = 0; o < 3; o++) cs.push([p, o]);
const es = []; for (let o = 0; o < 2; o++) es.push([EDGE_SLOT, o]); for (const p of U_EDGES) for (let o = 0; o < 2; o++) es.push([p, o]);
for (const [cp, co] of cs) for (const [ep, eo] of es) { const cube = buildCase(cp, co, ep, eo); if (hashState(trackedState2(cube)) === goal) continue; expect.add(classKey(cube)); }
console.log('F2L algs:', F2L.length, ' distinct cases:', got.size, ' possible cases:', expect.size);
if (F2L.length !== 41 || got.size !== 41 || expect.size !== 41 || [...expect].some((k) => !got.has(k))) fail('F2L coverage');

// ---- Cross (white on top: cube turned z2). Other three cross edges solved before, all four after.
{ const rot = new Cube().apply('z2'); const ref = rot.facelets(); const crossKeys = [...ref.keys()].filter((k) => { const [x, y, z] = k.split('|')[0].split(',').map(Number); return y === 1 && (x === 0) !== (z === 0); });
  const state = (cube, keys) => keys.map((k) => cube.facelets().get(k)).join('');
  const seen = new Set();
  for (const c of CROSS) {
    const base = new Cube().apply('z2').apply(invertAlg(c.alg)); const done = base.clone().apply(c.alg);
    if (crossKeys.some((k) => done.facelets().get(k) !== ref.get(k))) fail('Cross ' + c.n + ': cross not completed');
    const e = base.cubies.find((q) => q.home.join() === '0,-1,1'); const ok = crossKeys.filter((k) => base.facelets().get(k) === ref.get(k)).length;
    if (ok !== 6 && !(ok >= 6)) fail('Cross ' + c.n + ': other cross edges not in place (' + ok + ')');
    seen.add(c.edge + c.white);
  }
  console.log('Cross algs:', CROSS.length, ' distinct situations:', seen.size); if (CROSS.length !== 11 || seen.size !== 11) fail('Cross coverage'); }

// ---- PLL: LL-only effect, top stays oriented, and permutation type is right modulo AUF
const U = ['', 'U', 'U2', "U'"];
const cyc = (cube) => { const ll = cube.cubies.filter((q) => q.pos[1] === 1 && (q.pos[0] || q.pos[2])); const m = new Map(ll.map((q) => [q.home.join(), q.pos.join()])); const seen = new Set(); const o = { c: [], e: [] }; let disp = 0;
  for (const [h] of m) { if (seen.has(h)) continue; let len = 0, cur = h; const nz = h.split(',').filter((v) => v !== '0').length; do { seen.add(cur); len++; cur = m.get(cur); } while (cur !== h); if (len > 1) { (nz === 3 ? o.c : o.e).push(len); disp += len; } } return { s: JSON.stringify([o.c, o.e]), disp }; };
const TYPE = { Aa: '[[3],[]]', Ab: '[[3],[]]', E: '[[2,2],[]]', H: '[[],[2,2]]', Z: '[[],[2,2]]', Ua: '[[],[3]]', Ub: '[[],[3]]' };
for (const [n, a0] of Object.entries(PLL)) { const a = derot(a0);
  const c = new Cube().apply(a).normalize();
  if (!bottomTwoOk(c) || !topUp(c)) fail('PLL ' + n + ': touches F2L or orientation');
  const g = n[0] === 'G' ? '[[3],[3]]' : null; let best = null;
  for (const pre of U) for (const post of U) { const r = cyc(new Cube().apply(pre + ' ' + a + ' ' + post).normalize()); if (!best || r.disp < best.disp) best = r; }
  if (TYPE[n] && best.s !== TYPE[n]) fail('PLL ' + n + ' wrong permutation type ' + best.s);
  if (!TYPE[n] && !n.startsWith('G') && best.s !== '[[2],[2]]') fail('PLL ' + n + ' wrong permutation type ' + best.s);
  // exact-case: no AUF needed for canonical display -> flag algs whose own effect has leftover U turn
  const own = cyc(c); if (own.disp > best.disp + 0 && !n.startsWith('G')) console.log('  note: PLL ' + n + ' as written ends with an AUF (' + own.s + ')');
}
console.log('PLL algs:', Object.keys(PLL).length);

// ---- OLL
const seen = new Map(); const order = (s) => { let b = s, c = s; for (let i = 0; i < 3; i++) { c = c.slice(2) + c.slice(0, 2); if (c < b) b = c; } return b; };
for (let n = 1; n <= 57; n++) {
  const a = OLL[n]; if (!a) { fail('OLL ' + n + ' missing'); continue; }
  const c = new Cube().apply(a).normalize(); if (!bottomTwoOk(c)) fail('OLL ' + n + ': breaks F2L');
  const s = sig(a); const k = order(s); if (seen.has(k)) fail('OLL ' + n + ' duplicates ' + seen.get(k)); seen.set(k, n);
}
console.log('OLL algs:', Object.keys(OLL).length, ' distinct patterns:', seen.size);
console.log(bad ? `\n${bad} PROBLEM(S)` : '\nAll algorithms verified.');
process.exit(bad ? 1 : 0);

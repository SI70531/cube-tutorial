import { Cube, invertAlg } from '../js/cube-core.js';
import { MOVE_NAMES, PERMS, moveFace, trackedState2, applyPerm, hashState, buildCase, f2lSolved, CORNER_SLOT, EDGE_SLOT, U_CORNERS, U_EDGES } from './f2l-lib.mjs';
import fs from 'node:fs';

const NM = MOVE_NAMES.length;
const OPP = { R: 'L', L: 'R', U: 'D', D: 'U', F: 'B', B: 'F' };
const cost = (mi) => { const n = MOVE_NAMES[mi], f = n[0]; let c = 1; if (f === 'F') c += 0.45; if (f === 'L') c += 3; if (f === 'D') c += 3; if (n[1] === '2') c += 0.2; return c; };
const COST = MOVE_NAMES.map((_, i) => cost(i));
const invMove = (mi) => { const n = MOVE_NAMES[mi]; const inv = n.length === 1 ? n + "'" : n[1] === "'" ? n[0] : n; return MOVE_NAMES.indexOf(inv); };
const allowed = (prev, cur) => {
  if (prev < 0) return true; const pf = moveFace(prev), cf = moveFace(cur);
  if (pf === cf) return false;
  if (OPP[pf] === cf && 'LD'.includes(pf)) return false; // canonical order R before L, U before D
  return true;
};
function bfs(start, depth) {
  const table = new Map(); // hash -> {d, path, score, st}
  let level = [{ st: start, path: [], score: 0, last: -1 }];
  table.set(hashState(start), { d: 0, path: [], score: 0 });
  for (let d = 1; d <= depth; d++) {
    const next = new Map();
    for (const n of level) for (let mi = 0; mi < NM; mi++) {
      if (!allowed(n.last, mi)) continue;
      const st = applyPerm(n.st, PERMS[mi]); const h = hashState(st);
      const seen = table.get(h); if (seen && seen.d < d) continue;
      const score = n.score + COST[mi];
      const ex = next.get(h);
      if (!ex || score < ex.score) next.set(h, { st, path: n.path.concat(mi), score, last: mi, h });
    }
    level = [...next.values()];
    for (const n of level) table.set(n.h, { d, path: n.path, score: n.score });
  }
  return table;
}
const goal = trackedState2(new Cube());
console.time('back'); const BACK = bfs(goal, 5); console.timeEnd('back'); console.log('back states', BACK.size);

function solve(caseCube) {
  const start = trackedState2(caseCube);
  const fwd = bfs(start, 5);
  let best = null;
  for (const [h, f] of fwd) { const b = BACK.get(h); if (!b) continue;
    const len = f.d + b.d, score = f.score + b.score;
    if (!best || score < best.score) best = { len, score, f: f.path, b: b.path }; }
  if (!best) return null;
  const path = best.f.concat([...best.b].reverse().map(invMove));
  return { alg: path.map((m) => MOVE_NAMES[m]).join(' '), len: best.len, score: best.score };
}

// ---- enumerate the 149 non-solved placements, group into classes under U
const cornerStates = []; for (let o = 0; o < 3; o++) cornerStates.push([CORNER_SLOT, o]); for (const p of U_CORNERS) for (let o = 0; o < 3; o++) cornerStates.push([p, o]);
const edgeStates = []; for (let o = 0; o < 2; o++) edgeStates.push([EDGE_SLOT, o]); for (const p of U_EDGES) for (let o = 0; o < 2; o++) edgeStates.push([p, o]);
const goalHash = hashState(goal);
const classes = new Map();
for (const [cp, co] of cornerStates) for (const [ep, eo] of edgeStates) {
  const cube = buildCase(cp, co, ep, eo);
  if (hashState(trackedState2(cube)) === goalHash) continue;
  // 4 U-rotations
  const vars = []; let c = cube; for (let k = 0; k < 4; k++) { vars.push(c); c = c.clone().applyMove('U'); }
  const key = Math.min(...vars.map((v) => hashState(trackedState2(v))));
  if (!classes.has(key)) classes.set(key, { cube, vars: new Map(), cinfo: [cp, co], einfo: [ep, eo] });
  for (const v of vars) classes.get(key).vars.set(hashState(trackedState2(v)), v);
}
console.log('classes', classes.size);
const out = [];
let n = 0;
for (const [key, cl] of classes) {
  let best = null;
  for (const v of cl.vars.values()) { const s = solve(v); if (s && (!best || s.score < best.score)) best = { ...s, cube: v }; }
  n++;
  if (!best) { console.log('NO SOLUTION class', key); continue; }
  // independent verification
  const test = best.cube.clone().apply(best.alg).normalize();
  const ok = f2lSolved(test);
  out.push({ key, alg: best.alg, len: best.len, score: +best.score.toFixed(2), ok, variants: cl.vars.size, cornerSlot: cl.cinfo[0].join() === CORNER_SLOT.join(), edgeSlot: cl.einfo[0].join() === EDGE_SLOT.join() });
  process.stdout.write(`${n}/${classes.size} ${ok ? 'ok' : 'BAD'} ${best.len} ${best.alg}\n`);
}
fs.writeFileSync('tools/f2l-raw.json', JSON.stringify(out, null, 1));

// Cross cases: the 4th cross edge (DF) with the other three cross edges already in place.
import { Cube } from '../js/cube-core.js';
import { IDX, buildPerms, applyPerm, hashState } from './f2l-lib.mjs';
import fs from 'node:fs';
const { names: NAMES, perms: PERMS } = buildPerms(['R', 'U', 'F', 'L', 'D', 'B']);
const NM = NAMES.length;
const OPP = { R: 'L', L: 'R', U: 'D', D: 'U', F: 'B', B: 'F' };
const COST = NAMES.map((n) => 1 + (n[1] === '2' ? 0.2 : 0) + ('LDB'.includes(n[0]) ? 0.6 : 0));
const inv = (mi) => { const n = NAMES[mi]; return NAMES.indexOf(n.length === 1 ? n + "'" : n[1] === "'" ? n[0] : n); };
const allowed = (p, c) => p < 0 || (NAMES[p][0] !== NAMES[c][0] && !(OPP[NAMES[p][0]] === NAMES[c][0] && 'LDB'.includes(NAMES[p][0])));
const trackedEdges = (cube) => { const st = new Uint8Array(54); let n = 1;
  for (const q of new Cube().cubies) { /* ids */ }
  const ids = new Map(); let k = 1; for (const q of new Cube().cubies) for (let si = 0; si < q.stickers.length; si++) ids.set(q.id + ':' + si, k++);
  for (const q of cube.cubies) { const [x, y, z] = q.home; const isCrossEdge = y === -1 && (x === 0) !== (z === 0); if (!isCrossEdge) continue;
    for (let si = 0; si < q.stickers.length; si++) { const nk = q.pos.join(',') + '|' + cube.stickerNormal(q, q.stickers[si]).join(','); st[IDX.get(nk)] = ids.get(q.id + ':' + si); } }
  return st; };
function bfs(start, depth) {
  const table = new Map(); let level = [{ st: start, path: [], score: 0, last: -1 }]; table.set(hashState(start), { d: 0, path: [], score: 0 });
  for (let d = 1; d <= depth; d++) { const next = new Map();
    for (const n of level) for (let mi = 0; mi < NM; mi++) { if (!allowed(n.last, mi)) continue; const st = applyPerm(n.st, PERMS[mi]); const h = hashState(st);
      const seen = table.get(h); if (seen && seen.d < d) continue; const score = n.score + COST[mi]; const ex = next.get(h); if (!ex || score < ex.score) next.set(h, { st, path: n.path.concat(mi), score, last: mi, h }); }
    level = [...next.values()]; for (const n of level) table.set(n.h, { d, path: n.path, score: n.score }); }
  return table; }
const goal = trackedEdges(new Cube()); const BACK = bfs(goal, 4);
const solve = (cube) => { const fwd = bfs(trackedEdges(cube), 4); let best = null;
  for (const [h, f] of fwd) { const b = BACK.get(h); if (!b) continue; const score = f.score + b.score; if (!best || score < best.score) best = { score, len: f.d + b.d, f: f.path, b: b.path }; }
  if (!best) return null; return { alg: best.f.concat([...best.b].reverse().map(inv)).map((m) => NAMES[m]).join(' '), len: best.len, score: best.score }; };

// enumerate placements of the DF edge cubie (home 0,-1,1) over every free edge slot / orientation
const mulV = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const rots24 = (() => { const out = [], seen = new Set(); const gx = [1, 0, 0, 0, 0, -1, 0, 1, 0], gy = [0, 0, 1, 0, 1, 0, -1, 0, 0];
  const mul = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return o; };
  const q = [[1, 0, 0, 0, 1, 0, 0, 0, 1]]; seen.add(q[0].join()); while (q.length) { const m = q.pop(); out.push(m); for (const g of [gx, gy]) { const n = mul(g, m); if (!seen.has(n.join())) { seen.add(n.join()); q.push(n); } } } return out; })();
const slots = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if ([x, y, z].filter((v) => v === 0).length === 1) slots.push([x, y, z]);
const free = slots.filter((p) => !(p[1] === -1 && p.join() !== '0,-1,1')); // other three cross slots are occupied by solved edges
const place = (pos, oi) => { const c = new Cube(); const e = c.cubies.find((q) => q.home.join() === '0,-1,1'); const other = c.cubies.find((q) => q !== e && q.pos.join() === pos.join());
  const rs = rots24.filter((M) => mulV(M, e.home).join() === pos.join()); if (other) { const r2 = rots24.filter((M) => mulV(M, other.home).join() === e.pos.join()); other.pos = e.pos.slice(); other.rot = r2[0]; }
  e.pos = pos.slice(); e.rot = rs[oi]; return c; };
const goalH = hashState(goal); const classes = new Map();
for (const p of free) for (const oi of [0, 1]) { const c = place(p, oi); if (hashState(trackedEdges(c)) === goalH) continue;
  const vars = [c]; let v = c; for (let k = 1; k < 4; k++) { v = v.clone().applyMove('U'); vars.push(v); }
  const key = Math.min(...vars.map((x) => hashState(trackedEdges(x)))); if (!classes.has(key)) classes.set(key, new Map()); for (const x of vars) classes.get(key).set(hashState(trackedEdges(x)), x); }
console.log('classes', classes.size);
const faceOf = (n) => (n[1] === 1 ? 'U' : n[1] === -1 ? 'D' : n[2] === 1 ? 'F' : n[2] === -1 ? 'B' : n[0] === 1 ? 'R' : 'L');
const out = [];
for (const [key, vars] of classes) { let best = null; for (const v of vars.values()) { const s = solve(v); if (s && (!best || s.score < best.score)) best = { ...s, cube: v }; }
  const e = best.cube.cubies.find((q) => q.home.join() === '0,-1,1'); const dS = e.stickers.find((s) => s.c === 'D'); const dN = best.cube.stickerNormal(e, dS);
  const lab = (p) => (p[1] === 1 ? 'U' : p[1] === -1 ? 'D' : '') + (p[2] === 1 ? 'F' : p[2] === -1 ? 'B' : '') + (p[0] === 1 ? 'R' : p[0] === -1 ? 'L' : '');
  const ok = (() => { const t = best.cube.clone().apply(best.alg).normalize(); const f = t.facelets(), s = new Cube().facelets(); for (const [k, v] of s) { const [x, y, z] = k.split('|')[0].split(',').map(Number); if (y === -1 && (x === 0) !== (z === 0) && f.get(k) !== v) return false; } return true; })();
  out.push({ alg: best.alg, len: best.len, pos: lab(e.pos), white: faceOf(dN), ok }); console.log(ok ? 'ok ' : 'BAD', best.len, lab(e.pos).padEnd(3), 'white', faceOf(dN), best.alg); }
out.sort((a, b) => (a.pos.length - b.pos.length) || a.pos.localeCompare(b.pos) || a.white.localeCompare(b.white));
fs.writeFileSync('tools/cross-raw.json', JSON.stringify(out, null, 1));

// CFOP solver. Works on the cube model in cube-core.js and only uses the algorithm tables
// that the site itself shows (F2L 41, OLL 57, PLL 21), so every step of a solve is a case a learner can look up.
//
//   cross : optimal 4-edge cross on the bottom (exact distance table, cheapest among the optimal paths)
//   F2L   : for every unsolved slot, try short set-up moves + one of the 41 cases (with U adjustments, turned to
//           that slot), keep the shortest total, repeat 4 times
//   OLL   : look up the last-layer orientation pattern (any U adjustment) in the 57 cases
//   PLL   : look up the last-layer permutation (any U adjustment before and after) in the 21 cases
//
// A piece is described by the index (0..23) of its rotation matrix, because position = rotation * home.
// Moves then act on that index through small lookup tables.
import { Cube, parseAlg, invertAlg, quarterMatrix, moveInfo, derot } from './cube-core.js';
import { F2L } from './algs-f2l.js';
import { OLL, PLL } from './algs-oll-pll.js';

/* ---------------------------------------------------------------- rotations and pieces */
const mulM = (A, B) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o;
};
const mulV = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const ROT = [I3]; const ROT_IDX = new Map([[I3.join(), 0]]);
for (let i = 0; i < ROT.length; i++) for (const g of [quarterMatrix(0, 1), quarterMatrix(1, 1)]) {
  const n = mulM(g, ROT[i]); if (!ROT_IDX.has(n.join())) { ROT_IDX.set(n.join(), ROT.length); ROT.push(n); }
}
const ID = 0; // index of the identity rotation = "piece is solved"

const HOMES = []; // the 20 corners and edges
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if ((x ? 1 : 0) + (y ? 1 : 0) + (z ? 1 : 0) >= 2) HOMES.push([x, y, z]);
const PIECE = new Map(HOMES.map((h, i) => [h.join(), i]));
const P = (x, y, z) => PIECE.get([x, y, z].join());

// 18 moves (face x turns). TR[m][piece * 24 + r] = new rotation index.
const FACES = 'URFDLB';
const MV = [];
for (const f of FACES) for (const t of [1, -1, 2]) {
  const info = moveInfo(f, t); let M = I3; const Q = quarterMatrix(info.axis, info.sign);
  for (let i = 0; i < ((t % 4) + 4) % 4; i++) M = mulM(Q, M);
  MV.push({ face: f, fi: FACES.indexOf(f), turns: t, text: f + (t === 2 ? '2' : t === -1 ? "'" : ''), axis: info.axis, layers: info.layers, M });
}
const TR = MV.map((m) => {
  const tab = new Uint8Array(20 * 24);
  for (let p = 0; p < 20; p++) for (let r = 0; r < 24; r++) {
    const pos = mulV(ROT[r], HOMES[p]);
    tab[p * 24 + r] = m.layers.includes(pos[m.axis]) ? ROT_IDX.get(mulM(m.M, ROT[r]).join()) : r;
  }
  return tab;
});
const MOVE_W = { U: 1, R: 1, F: 1.5, D: 1.3, L: 1.5, B: 2 };
const moveCost = (m) => MOVE_W[m.face] * (m.turns === 2 ? 1.15 : 1);
const OPP = [3, 4, 5, 0, 1, 2]; // opposite face index in FACES order

const readState = (cube) => {
  const st = new Uint8Array(20);
  for (const q of cube.cubies) { const i = PIECE.get(q.home.join()); if (i !== undefined) st[i] = ROT_IDX.get(q.rot.join()); }
  return st;
};
const tokens = (s) => (s || '').split(/\s+/).filter(Boolean);
const joinTok = (a) => a.join(' ');
const AUF = ['', 'U', 'U2', "U'"];

/* ---------------------------------------------------------------- whole-cube orientation */
const centresHome = (c) => c.cubies.every((q) => q.home.filter((v) => v).length !== 1 || q.pos.join() === q.home.join());
const ROT_TOKENS = ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2'];
// Shortest run of x/y/z that brings the centres back home ([] if they already are).
export function reorientTokens(cube) {
  if (centresHome(cube)) return [];
  let frontier = [{ c: cube, seq: [] }];
  for (let d = 0; d < 3; d++) {
    const next = [];
    for (const n of frontier) for (const t of ROT_TOKENS) {
      const c = n.c.clone().apply(t); const seq = [...n.seq, t];
      if (centresHome(c)) return seq;
      next.push({ c, seq });
    }
    frontier = next;
  }
  throw new Error('cannot re-orient');
}
// An algorithm that leaves the centres turned (PLL V) gets the rotation that puts them back.
const fixTokens = (alg) => reorientTokens(new Cube().apply(alg));

/* ---------------------------------------------------------------- cross */
const CROSS_P = [P(0, -1, 1), P(1, -1, 0), P(0, -1, -1), P(-1, -1, 0)];
let crossDist = null;
const crossKey = (a, b, c, d) => ((d * 24 + c) * 24 + b) * 24 + a;
function buildCrossTable() {
  const dist = new Uint8Array(24 ** 4).fill(255);
  const q = new Int32Array(190080 + 64); let h = 0, t = 0;
  const k0 = crossKey(ID, ID, ID, ID); dist[k0] = 0; q[t++] = k0;
  while (h < t) {
    const k = q[h++]; const d = dist[k] + 1;
    const a = k % 24, b = ((k / 24) | 0) % 24, c = ((k / 576) | 0) % 24, e = (k / 13824) | 0;
    for (let m = 0; m < 18; m++) {
      const T = TR[m];
      const nk = crossKey(T[CROSS_P[0] * 24 + a], T[CROSS_P[1] * 24 + b], T[CROSS_P[2] * 24 + c], T[CROSS_P[3] * 24 + e]);
      if (dist[nk] === 255) { dist[nk] = d; q[t++] = nk; }
    }
  }
  return dist;
}
function solveCross(st) {
  if (!crossDist) crossDist = buildCrossTable();
  const memo = new Map();
  const best = (a, b, c, e) => {
    const k = crossKey(a, b, c, e); const d = crossDist[k];
    if (d === 0) return { cost: 0, seq: [] };
    const hit = memo.get(k); if (hit) return hit;
    let res = null;
    for (let m = 0; m < 18; m++) {
      const T = TR[m];
      const na = T[CROSS_P[0] * 24 + a], nb = T[CROSS_P[1] * 24 + b], nc = T[CROSS_P[2] * 24 + c], ne = T[CROSS_P[3] * 24 + e];
      if (crossDist[crossKey(na, nb, nc, ne)] !== d - 1) continue;
      const sub = best(na, nb, nc, ne); const cost = moveCost(MV[m]) + sub.cost;
      if (!res || cost < res.cost - 1e-9) res = { cost, seq: [MV[m].text, ...sub.seq] };
    }
    memo.set(k, res); return res;
  };
  return best(st[CROSS_P[0]], st[CROSS_P[1]], st[CROSS_P[2]], st[CROSS_P[3]]).seq;
}

/* ---------------------------------------------------------------- F2L library */
// slot k is the front-right slot turned k times by y: R->F, F->L, L->B, B->R
const SLOT_MAP = { R: 'F', F: 'L', L: 'B', B: 'R', r: 'f', f: 'l', l: 'b', b: 'r' };
const SLOT_CORNER = [[1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
const SLOT_EDGE = [[1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]];
const SLOT_NAME = ['FR', 'FL', 'BL', 'BR'];
const turnAlg = (alg, k) => tokens(alg).map((t) => { let f = t[0]; for (let i = 0; i < k; i++) f = SLOT_MAP[f] || f; return f + t.slice(1); });
const SOLVED = new Cube();
let f2lLib = null; // [slot] -> Map(key -> entry)
function buildF2LLib() {
  const lib = [];
  for (let k = 0; k < 4; k++) {
    const cp = P(...SLOT_CORNER[k]), ep = P(...SLOT_EDGE[k]); const map = new Map();
    for (const e of F2L) for (const pre of AUF) {
      const alg = turnAlg(derot(e.alg), k); const seq = [...tokens(pre), ...alg];
      const st = readState(SOLVED.clone().apply(invertAlg(joinTok(seq))));
      const key = st[cp] * 24 + st[ep];
      const old = map.get(key);
      if (!old || seq.length < old.len) map.set(key, { n: e.n, pre, alg: joinTok(alg), len: seq.length, seq, cost: seq.reduce((s, t) => s + MOVE_W[t[0]] * (t[1] === '2' ? 1.15 : 1), 0) });
    }
    lib.push(map);
  }
  return lib;
}

/* ---------------------------------------------------------------- OLL / PLL libraries */
const LL_CORNERS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1]];
const LL_EDGES = [[0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0]];
const LL_HOMES = [...LL_CORNERS, ...LL_EDGES];
const LL_P = LL_HOMES.map((h) => P(...h));
const LL_POS = new Map(LL_HOMES.map((h, i) => [h.join(), i]));
const dirCode = (n) => (n[0] ? (n[0] > 0 ? 0 : 1) : n[1] ? (n[1] > 0 ? 2 : 3) : (n[2] > 0 ? 4 : 5));
// where the yellow (U-coloured) sticker of the piece sitting at each last-layer position points
const ollKey = (st) => {
  const out = new Array(8);
  LL_P.forEach((p, i) => { const R = ROT[st[p]]; out[LL_POS.get(mulV(R, LL_HOMES[i]).join())] = dirCode([R[1], R[4], R[7]]); });
  return out.join('');
};
const SOLVED_OLL = ollKey(readState(SOLVED));
const pllKey = (st) => LL_P.map((p) => st[p]).join(',');
const SOLVED_PLL = pllKey(readState(SOLVED));
const lowerSolved = (st) => HOMES.every((h, i) => h[1] === 1 || st[i] === ID);
let ollLib = null, pllLib = null;
function buildOLLLib() {
  const map = new Map();
  for (const n of Object.keys(OLL)) for (const pre of AUF) {
    const alg = tokens(derot(OLL[n])); const fix = fixTokens(derot(OLL[n])); const seq = [...tokens(pre), ...alg, ...fix];
    const st = readState(SOLVED.clone().apply(invertAlg(joinTok(seq))));
    if (!lowerSolved(st)) throw new Error('OLL ' + n + ' does not keep F2L');
    const key = ollKey(st); const old = map.get(key);
    if (!old || seq.length < old.len) map.set(key, { n: +n, pre, alg: joinTok(alg), fix: joinTok(fix), len: seq.length, seq });
  }
  return map;
}
function buildPLLLib() {
  const map = new Map();
  const put = (name, pre, alg, fix, post) => {
    const seq = [...tokens(pre), ...tokens(alg), ...tokens(fix), ...tokens(post)];
    const st = readState(SOLVED.clone().apply(invertAlg(joinTok(seq))));
    if (!lowerSolved(st)) throw new Error('PLL ' + name + ' does not keep F2L');
    const key = pllKey(st); const old = map.get(key);
    if (!old || seq.length < old.len) map.set(key, { name, pre, alg, fix, post, len: seq.length, seq });
  };
  for (const pre of AUF) put(null, pre, '', '', '');
  for (const name of Object.keys(PLL)) {
    const fix = joinTok(fixTokens(derot(PLL[name])));
    for (const pre of AUF) for (const post of AUF) put(name, pre, derot(PLL[name]), fix, post);
  }
  return map;
}

/* ---------------------------------------------------------------- F2L search */
function solveF2L(cube, onStage) {
  if (!f2lLib) f2lLib = buildF2LLib();
  const slotsDone = [false, false, false, false];
  const TP = [...CROSS_P]; for (let k = 0; k < 4; k++) TP.push(P(...SLOT_CORNER[k]), P(...SLOT_EDGE[k]));
  let pairNo = 0;
  for (let round = 0; round < 8 && !slotsDone.every(Boolean); round++) {
    let st = readState(cube);
    // pairs that are already in place cost nothing
    let again = false;
    for (let k = 0; k < 4; k++) if (!slotsDone[k] && st[TP[4 + 2 * k]] === ID && st[TP[5 + 2 * k]] === ID) { slotsDone[k] = true; pairNo++; onStage({ kind: 'f2l', pair: pairNo, slot: SLOT_NAME[k], already: true, moves: [] }); again = true; }
    if (again || slotsDone.every(Boolean)) continue;

    const start = TP.map((p) => st[p]);
    let best = null;
    const stack = [start]; const path = [];
    const consider = (S, depth) => {
      for (let i = 0; i < 4; i++) if (S[i] !== ID) return;
      for (let k = 0; k < 4; k++) if (slotsDone[k] && (S[4 + 2 * k] !== ID || S[5 + 2 * k] !== ID)) return;
      for (let k = 0; k < 4; k++) {
        if (slotsDone[k]) continue;
        const c = S[4 + 2 * k], e = S[5 + 2 * k];
        let len, ent = null, cost = 0;
        if (c === ID && e === ID) len = 0;
        else { ent = f2lLib[k].get(c * 24 + e); if (!ent) continue; len = ent.len; cost = ent.cost; }
        const total = depth + len; for (const m of path) cost += moveCost(m);
        if (!best || total < best.total || (total === best.total && cost < best.cost - 1e-9)) best = { total, cost, slot: k, ent, setup: path.map((m) => m.text) };
      }
    };
    const dfs = (depth, maxD, lastFace) => {
      const S = stack[depth];
      consider(S, depth);
      if (depth === maxD) return;
      if (best && depth + 1 >= best.total) return;
      if (!stack[depth + 1]) stack[depth + 1] = new Uint8Array(TP.length);
      const N = stack[depth + 1];
      for (let m = 0; m < 18; m++) {
        const mv = MV[m];
        if (mv.fi === lastFace || (lastFace >= 0 && OPP[mv.fi] === lastFace && mv.fi < lastFace)) continue;
        const T = TR[m];
        for (let i = 0; i < TP.length; i++) N[i] = T[TP[i] * 24 + S[i]];
        path.push(mv); dfs(depth + 1, maxD, mv.fi); path.pop();
      }
    };
    for (const maxD of [4, 5, 6]) { dfs(0, maxD, -1); if (best) break; }
    if (!best) throw new Error('F2L: no solution found');
    const k = best.slot; pairNo++; slotsDone[k] = true;
    const moves = [...best.setup, ...(best.ent ? best.ent.seq : [])];
    cube.apply(joinTok(moves));
    onStage({ kind: 'f2l', pair: pairNo, slot: SLOT_NAME[k], n: best.ent ? best.ent.n : null, setup: joinTok(best.setup), pre: best.ent ? best.ent.pre : '', alg: best.ent ? best.ent.alg : '', moves });
  }
  if (!slotsDone.every(Boolean)) throw new Error('F2L incomplete');
}

/* ---------------------------------------------------------------- the whole solve */
export const stageMoveCount = (s) => s.moves.length;
// Returns { stages: [...], moves: [...] } or { solved: true }. `cube` is not changed.
export function solveCFOP(cube) {
  const c = cube.clone(); const stages = [];
  const add = (s) => { stages.push(s); };
  const orient = reorientTokens(c);
  if (orient.length) { c.apply(joinTok(orient)); add({ kind: 'orient', moves: orient }); }

  let st = readState(c);
  if (st.every((r) => r === ID)) return { solved: true, stages: orient.length ? stages : [], moves: orient };

  const cross = solveCross(st);
  c.apply(joinTok(cross)); add({ kind: 'cross', moves: cross });

  solveF2L(c, add);

  st = readState(c);
  if (!lowerSolved(st)) throw new Error('F2L failed');
  if (!ollLib) ollLib = buildOLLLib();
  const ok = ollKey(st);
  if (ok === SOLVED_OLL) add({ kind: 'oll', skipped: true, moves: [] });
  else {
    const e = ollLib.get(ok); if (!e) throw new Error('OLL: unknown pattern ' + ok);
    c.apply(joinTok(e.seq)); add({ kind: 'oll', n: e.n, pre: e.pre, alg: e.alg, fix: e.fix, moves: e.seq });
  }

  st = readState(c);
  if (!pllLib) pllLib = buildPLLLib();
  const pk = pllKey(st);
  if (pk === SOLVED_PLL) add({ kind: 'pll', skipped: true, moves: [] });
  else {
    const e = pllLib.get(pk); if (!e) throw new Error('PLL: unknown permutation');
    c.apply(joinTok(e.seq)); add({ kind: 'pll', name: e.name, pre: e.pre, alg: e.alg, fix: e.fix, post: e.post, moves: e.seq });
  }

  if (!readState(c).every((r) => r === ID) || !centresHome(c)) throw new Error('solver did not finish');
  const moves = []; for (const s of stages) moves.push(...s.moves);
  return { stages, moves };
}

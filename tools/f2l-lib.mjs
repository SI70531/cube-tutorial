// Shared helpers for F2L case construction and search (Node only).
import { Cube, parseAlg, invertAlg } from '../js/cube-core.js';

// ---- facelet indexing and move permutations
const solved = new Cube();
const keyOf = (q, s) => q.pos.join(',') + '|' + solved.stickerNormal(q, s).join(',');
export const KEYS = []; export const IDX = new Map();
{ const f = new Cube(); for (const q of f.cubies) for (const s of q.stickers) { const k = keyOf(q, s); IDX.set(k, KEYS.length); KEYS.push(k); } }
const labelOf = new Map(); // key -> label at home
{ let i = 0; for (const q of solved.cubies) for (let si = 0; si < q.stickers.length; si++) labelOf.set(keyOf(q, q.stickers[si]), i++); }
export function buildPerms(faces) {
  const names = [], perms = [];
  const homeIdx = new Map();
  { let i = 0; for (const q of solved.cubies) for (let si = 0; si < q.stickers.length; si++) { homeIdx.set(i, IDX.get(keyOf(q, q.stickers[si]))); i++; } }
  for (const f of faces) for (const suf of ['', "'", '2']) {
    const c = new Cube(); c.apply(f + suf);
    const perm = new Uint8Array(54);
    let i = 0;
    for (const q of c.cubies) for (let si = 0; si < q.stickers.length; si++) {
      const nk = q.pos.join(',') + '|' + c.stickerNormal(q, q.stickers[si]).join(',');
      perm[IDX.get(nk)] = homeIdx.get(i); i++;
    }
    names.push(f + suf); perms.push(perm);
  }
  return { names, perms };
}
const _def = buildPerms(['R', 'U', 'F', 'L', 'D']);
export const MOVE_NAMES = _def.names, PERMS = _def.perms;
export const moveFace = (mi) => MOVE_NAMES[mi][0];

// ---- tracked piece state (cross + 4 corners + 4 middle edges); LL pieces are blank
export const trackedCubie = (q) => {
  const [x, y, z] = q.home; const nz = (x ? 1 : 0) + (y ? 1 : 0) + (z ? 1 : 0);
  if (y === -1) return true;            // whole bottom layer (cross + corners) incl. centre (harmless)
  if (y === 0 && nz === 2) return true; // middle-layer edges
  return false;
};
export function trackedState(cube) {
  const st = new Uint8Array(54);
  for (const q of cube.cubies) if (trackedCubie(q)) for (let si = 0; si < q.stickers.length; si++) {
    const nk = q.pos.join(',') + '|' + cube.stickerNormal(q, q.stickers[si]).join(',');
    st[IDX.get(nk)] = 1 + q.id * 3 % 200 + si; // ids need only be unique per sticker
  }
  return st;
}
// unique ids: use a compact counter instead of the modular trick
let _ids = null;
export function trackedState2(cube) {
  if (!_ids) { _ids = new Map(); let n = 1; for (const q of new Cube().cubies) for (let si = 0; si < q.stickers.length; si++) _ids.set(q.id + ':' + si, n++); }
  const st = new Uint8Array(54);
  for (const q of cube.cubies) if (trackedCubie(q)) for (let si = 0; si < q.stickers.length; si++) {
    const nk = q.pos.join(',') + '|' + cube.stickerNormal(q, q.stickers[si]).join(',');
    st[IDX.get(nk)] = _ids.get(q.id + ':' + si);
  }
  return st;
}
export function applyPerm(st, p) { const o = new Uint8Array(54); for (let i = 0; i < 54; i++) o[i] = st[p[i]]; return o; }
export function hashState(st) {
  let h1 = 0x811c9dc5 | 0, h2 = 0x9747b28c | 0;
  for (let i = 0; i < 54; i++) { const v = st[i] + 1; h1 = Math.imul(h1 ^ v, 16777619); h2 = Math.imul(h2 + v, 0x85ebca6b) ^ (h2 >>> 13); }
  return (h1 >>> 0) * 2097152 + ((h2 >>> 0) & 0x1fffff);
}

// ---- case construction
const ROT24 = (() => {
  const mats = []; const seen = new Set();
  const gen = [[1, 0, 0, 0, 0, -1, 0, 1, 0], [0, 0, 1, 0, 1, 0, -1, 0, 0]]; // x,y quarter
  const mul = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  const q = [[1, 0, 0, 0, 1, 0, 0, 0, 1]]; seen.add(q[0].join());
  while (q.length) { const m = q.pop(); mats.push(m); for (const g of gen) { const n = mul(g, m); if (!seen.has(n.join())) { seen.add(n.join()); q.push(n); } } }
  return mats;
})();
const mulV = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const rotsTo = (home, pos) => ROT24.filter((M) => mulV(M, home).join() === pos.join());
export const CORNER_SLOT = [1, -1, 1], EDGE_SLOT = [1, 0, 1];
export const U_CORNERS = [[1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1]];
export const U_EDGES = [[0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0]];
// Put the FR pair at (cpos, co) and (epos, eo); other displaced cubies swap into the vacated spots.
export function buildCase(cpos, co, epos, eo) {
  const cube = new Cube();
  const corner = cube.cubies.find((q) => q.home.join() === CORNER_SLOT.join());
  const edge = cube.cubies.find((q) => q.home.join() === EDGE_SLOT.join());
  const place = (piece, pos, oi) => {
    const other = cube.cubies.find((q) => q !== piece && q.pos.join() === pos.join());
    const rots = rotsTo(piece.home, pos);
    if (other) { // move the other cubie into the piece's old position
      const r2 = rotsTo(other.home, piece.pos);
      other.pos = piece.pos.slice(); other.rot = r2[0];
    }
    piece.pos = pos.slice(); piece.rot = rots[oi];
  };
  place(corner, cpos, co); place(edge, epos, eo);
  return cube;
}
export const f2lSolved = (cube) => {
  const f = cube.facelets(), s = new Cube().facelets();
  for (const [k, v] of s) { const y = +k.split('|')[0].split(',')[1]; if (y <= 0 && f.get(k) !== v) return false; }
  return true;
};

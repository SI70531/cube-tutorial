// Pure cube model (no rendering). Shared by the browser and the Node verification tools.
// Coordinates: +x = R, +y = U, +z = F. Each cubie keeps its position and a 3x3 rotation.

export const FACE_COLOR = {
  U: '#ffd500', D: '#f4f4f0', F: '#00a651', B: '#0a55c4', R: '#ff6b1a', L: '#d3122f',
};
export const NORMALS = {
  U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0],
};
const LETTER_OF = (n) => {
  if (n[1] === 1) return 'U'; if (n[1] === -1) return 'D';
  if (n[2] === 1) return 'F'; if (n[2] === -1) return 'B';
  if (n[0] === 1) return 'R'; return 'L';
};

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mulV = (M, v) => [
  M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
  M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
  M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
];
const mulM = (A, B) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o;
};
// Rotation matrix about an axis (0=x,1=y,2=z) by `sign` * 90 degrees (right-hand rule).
export function quarterMatrix(axis, sign) {
  const s = sign, c = 0;
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

// move letter -> [axis, layers, sign of one clockwise quarter turn]
const MOVES = {
  R: [0, [1], -1], L: [0, [-1], 1], M: [0, [0], 1], r: [0, [0, 1], -1], l: [0, [-1, 0], 1], x: [0, [-1, 0, 1], -1],
  U: [1, [1], -1], D: [1, [-1], 1], E: [1, [0], 1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1], y: [1, [-1, 0, 1], -1],
  F: [2, [1], -1], B: [2, [-1], 1], S: [2, [0], -1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1], z: [2, [-1, 0, 1], -1],
};

export function parseAlg(str) {
  return (str || '').replace(/[()]/g, ' ').split(/\s+/).filter(Boolean).map((t) => {
    const m = /^([RLUDFBMESrludfbxyz])(2'?|'|)$/.exec(t);
    if (!m) throw new Error('Bad move: ' + t);
    const face = m[1];
    let turns = 1;
    if (m[2].startsWith('2')) turns = 2; else if (m[2] === "'") turns = -1;
    return { face, turns, text: t };
  });
}
export function invertAlg(str) {
  return parseAlg(str).reverse().map((m) => m.turns === 2 ? m.face + '2' : m.turns === 1 ? m.face + "'" : m.face).join(' ');
}
export function moveInfo(face, turns) {
  const [axis, layers, sign] = MOVES[face];
  return { axis, layers, quarters: turns, sign, angle: sign * turns * (Math.PI / 2) };
}

export class Cube {
  constructor(skipInit) {
    this.cubies = [];
    if (skipInit) return;
    let id = 0;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const stickers = [];
      if (x) stickers.push({ n: [x, 0, 0], c: LETTER_OF([x, 0, 0]) });
      if (y) stickers.push({ n: [0, y, 0], c: LETTER_OF([0, y, 0]) });
      if (z) stickers.push({ n: [0, 0, z], c: LETTER_OF([0, 0, z]) });
      this.cubies.push({ id: id++, home: [x, y, z], pos: [x, y, z], rot: I3.slice(), stickers });
    }
  }
  clone() {
    const c = new Cube(true);
    c.cubies = this.cubies.map((q) => ({ id: q.id, home: q.home, pos: q.pos.slice(), rot: q.rot.slice(), stickers: q.stickers }));
    return c;
  }
  layerCubies(axis, layers) { return this.cubies.filter((q) => layers.includes(q.pos[axis])); }
  rotateLayer(axis, layers, sign, quarters) {
    const k = ((quarters % 4) + 4) % 4;
    let M = I3;
    const Q = quarterMatrix(axis, sign);
    for (let i = 0; i < k; i++) M = mulM(Q, M);
    for (const q of this.layerCubies(axis, layers)) { q.pos = mulV(M, q.pos).map(Math.round); q.rot = mulM(M, q.rot); }
  }
  applyMove(face, turns = 1) {
    const [axis, layers, sign] = MOVES[face];
    this.rotateLayer(axis, layers, sign, turns);
    return this;
  }
  apply(alg) {
    for (const m of parseAlg(alg)) this.applyMove(m.face, m.turns);
    return this;
  }
  // Rotate the whole cube so that the centres are back where they started.
  normalize() {
    const cen = (face) => {
      const home = NORMALS[face];
      const q = this.cubies.find((c) => c.home[0] === home[0] && c.home[1] === home[1] && c.home[2] === home[2]);
      return mulV(q.rot, home);
    };
    const nU = cen('U'), nF = cen('F');
    const nR = [nU[1] * nF[2] - nU[2] * nF[1], nU[2] * nF[0] - nU[0] * nF[2], nU[0] * nF[1] - nU[1] * nF[0]];
    const Q = [...nR, ...nU, ...nF];
    for (const q of this.cubies) { q.pos = mulV(Q, q.pos).map(Math.round); q.rot = mulM(Q, q.rot); }
    return this;
  }
  // Map "x,y,z|nx,ny,nz" -> colour letter (current state)
  facelets() {
    const m = new Map();
    for (const q of this.cubies) for (const s of q.stickers) {
      const n = mulV(q.rot, s.n);
      m.set(q.pos.join(',') + '|' + n.join(','), s.c);
    }
    return m;
  }
  stickerNormal(q, s) { return mulV(q.rot, s.n); }
}

export function solvedFacelets() { return new Cube().facelets(); }
export function stateFromAlg(alg) { return new Cube().apply(alg).normalize(); }
// The cube a learner would have in front of them for a case solved by `alg`.
export function caseCube(alg) { return stateFromAlg(invertAlg(alg)); }

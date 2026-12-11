import { Cube, solvedFacelets } from '../js/cube-core.js';
const sol = solvedFacelets();
const same = (a, b) => { const A = new Cube().apply(a).normalize().facelets(), B = new Cube().apply(b).normalize().facelets(); for (const [k, v] of A) if (B.get(k) !== v) return false; return true; };
const isSolved = (a) => same(a, '');
const t = [
  ['sexy^6', isSolved("R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'")],
  ['R4', isSolved('R R R R')],
  ['r = R M\'', same('r', "R M'")], ['l = L M', same('l', 'L M')], ['u = U E\'', same('u', "U E'")],
  ['d = D E', same('d', 'D E')], ['f = F S', same('f', 'F S')], ['b = B S\'', same('b', "B S'")],
  ['x = R M\' L\'', same('x', "R M' L'")], ['y = U E\' D\'', same('y', "U E' D'")], ['z = F S B\'', same('z', "F S B'")],
  ['Tperm^2', isSolved("R U R' U' R' F R2 U' R' U' R U R' F' R U R' U' R' F R2 U' R' U' R U R' F'")],
  ['x4', isSolved('x x x x')],
  ['R != solved', !isSolved('R')],
];
for (const [n, ok] of t) console.log(ok ? 'ok  ' : 'FAIL', n);
// chirality / direction check: R moves FR edge (1,0,1) to UR (1,1,0)
const c = new Cube().apply('R'); const q = c.cubies.find(q => q.home.join() === '1,0,1'); console.log('FR edge after R at', q.pos.join());

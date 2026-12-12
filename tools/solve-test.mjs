// Stress test for js/solver.js: random scrambles (including whole-cube turns and slices) must always end solved.
import { Cube } from '../js/cube-core.js';
import { solveCFOP } from '../js/solver.js';

const N = +process.argv[2] || 2000;
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = (s) => s[Math.floor(rnd() * s.length)];
const scramble = (len, letters) => { const out = []; let last = ''; while (out.length < len) { const f = pick(letters); if (f === last) continue; last = f; out.push(f + pick(['', "'", '2'])); } return out.join(' '); };

const isSolved = (c) => c.cubies.every((q) => q.pos.join() === q.home.join() && (q.home.filter((v) => v).length < 2 || q.rot.join() === '1,0,0,0,1,0,0,0,1'));
const sums = { cross: 0, f2l: 0, oll: 0, pll: 0, orient: 0 }; let total = 0, maxTotal = 0, bad = 0, skipOLL = 0, skipPLL = 0, preSolved = 0;
const t0 = Date.now(); let slowest = 0;
for (let i = 0; i < N; i++) {
  const sc = i % 10 === 0 ? scramble(25, 'UDFBRLMExyzrludfb') : scramble(22, 'UDFBRL');
  const cube = new Cube().apply(sc);
  const t = Date.now();
  let res;
  try { res = solveCFOP(cube); } catch (e) { console.log('ERROR', e.message, '| scramble:', sc); bad++; continue; }
  slowest = Math.max(slowest, Date.now() - t);
  const test = cube.clone().apply(res.moves.join(' '));
  if (!isSolved(test)) { console.log('NOT SOLVED | scramble:', sc); bad++; continue; }
  for (const s of res.stages) { sums[s.kind] += s.moves.length; if (s.kind === 'oll' && s.skipped) skipOLL++; if (s.kind === 'pll' && s.skipped) skipPLL++; }
  total += res.moves.length; maxTotal = Math.max(maxTotal, res.moves.length);
}
const n = N - bad;
console.log(`solved ${n}/${N} in ${Date.now() - t0} ms (slowest single solve ${slowest} ms)`);
console.log('average moves  total', (total / n).toFixed(1), '| cross', (sums.cross / n).toFixed(1), '| F2L', (sums.f2l / n).toFixed(1), '| OLL', (sums.oll / n).toFixed(1), '| PLL', (sums.pll / n).toFixed(1), '| max total', maxTotal);
console.log('OLL skips', skipOLL, '| PLL skips', skipPLL);
// special states
for (const [name, sc] of [['solved', ''], ['one move', 'R'], ['U only', 'U2'], ['sexy x6', "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'"], ['whole cube turn', 'x y']]) {
  const r = solveCFOP(new Cube().apply(sc));
  const t = new Cube().apply(sc).apply((r.moves || []).join(' '));
  console.log(name.padEnd(16), isSolved(t) ? 'ok' : 'FAIL', r.solved ? '(already solved)' : (r.moves.length + ' moves'));
}
process.exit(bad ? 1 : 0);

import { caseCube } from '../js/cube-core.js';
import { OLL } from '../js/algs-oll-pll.js';
const order = [[0,1,1],[1,1,1],[1,1,0],[1,1,-1],[0,1,-1],[-1,1,-1],[-1,1,0],[-1,1,1]];
export const sig = (alg) => { const c = caseCube(alg);
  return order.map(p => { const q = c.cubies.find(q => q.pos.join() === p.join()); const s = q.stickers.find(s => s.c === 'U'); const n = c.stickerNormal(q, s); if (n[1] === 1) return 0; const corner = p[0] !== 0 && p[2] !== 0; if (!corner) return 1; return ((n[0] !== 0) !== (p[0] * p[2] < 0)) ? 1 : 2; }).join(''); };
if (process.argv[1].endsWith('oll-sig.mjs')) for (const n of [21,22,23,24,25,26,27]) console.log(n, sig(OLL[n]));

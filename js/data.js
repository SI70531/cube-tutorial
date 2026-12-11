// Unified case data for the site: groups, labels and bilingual descriptions.
import { CROSS } from './algs-cross.js';
import { F2L } from './algs-f2l.js';
import { OLL, PLL } from './algs-oll-pll.js';

const FZ = { U: '上', D: '下', F: '前', B: '後', R: '右', L: '左' };
const FE = { U: 'U (up)', D: 'D (down)', F: 'F (front)', B: 'B (back)', R: 'R (right)', L: 'L (left)' };

export const GROUPS = {
  cross: [
    { id: 'opp', zh: '邊塊在對面層（黃色那層）', en: 'Edge in the opposite layer (yellow side)' },
    { id: 'mid', zh: '邊塊在中層', en: 'Edge in the middle layer' },
    { id: 'cross', zh: '邊塊在十字層（方向錯）', en: 'Edge in the cross layer, flipped' },
  ],
  f2l: [
    { id: 'top0', zh: '都在頂層・白色朝上', en: 'Both on top · white faces up' },
    { id: 'top1', zh: '都在頂層・白色朝右', en: 'Both on top · white faces right' },
    { id: 'top2', zh: '都在頂層・白色朝前', en: 'Both on top · white faces front' },
    { id: 'edgeSlot', zh: '邊塊已在槽內', en: 'Edge already in the slot' },
    { id: 'cornerSlot', zh: '角塊已在槽內', en: 'Corner already in the slot' },
    { id: 'both', zh: '兩塊都在槽內', en: 'Both in the slot' },
  ],
  oll: [
    { id: 'cross', zh: '十字（邊全翻）', en: 'Cross · OCLL' },
    { id: 'dot', zh: '點形', en: 'Dot' },
    { id: 'square', zh: '方形', en: 'Square' },
    { id: 'small', zh: '小閃電', en: 'Small lightning' },
    { id: 'big', zh: '大閃電', en: 'Big lightning' },
    { id: 'fish', zh: '魚形', en: 'Fish' },
    { id: 'knight', zh: '騎士步', en: 'Knight move' },
    { id: 'awk', zh: '怪形', en: 'Awkward' },
    { id: 'p', zh: 'P 形', en: 'P shape' },
    { id: 't', zh: 'T 形', en: 'T shape' },
    { id: 'c', zh: 'C 形', en: 'C shape' },
    { id: 'w', zh: 'W 形', en: 'W shape' },
    { id: 'i', zh: 'I 形', en: 'I shape' },
    { id: 'l', zh: 'L 形', en: 'L shape' },
    { id: 'co', zh: '角全翻', en: 'Corners oriented' },
  ],
  pll: [
    { id: 'edges', zh: '只換邊', en: 'Edges only' },
    { id: 'corners', zh: '只換角', en: 'Corners only' },
    { id: 'adj', zh: '換相鄰角＋邊', en: 'Adjacent corner swap' },
    { id: 'diag', zh: '換對角＋邊', en: 'Diagonal corner swap' },
    { id: 'g', zh: 'G 型', en: 'G perms' },
  ],
};

const OLL_GROUP = {
  cross: [21, 22, 23, 24, 25, 26, 27], dot: [1, 2, 3, 4, 17, 18, 19, 20], square: [5, 6], small: [7, 8, 11, 12],
  big: [39, 40], fish: [9, 10, 35, 37], knight: [13, 14, 15, 16], awk: [29, 30, 41, 42], p: [31, 32, 43, 44],
  t: [33, 45], c: [34, 46], w: [36, 38], i: [51, 52, 55, 56], l: [47, 48, 49, 50, 53, 54], co: [28, 57],
};
const PLL_GROUP = {
  edges: ['H', 'Ua', 'Ub', 'Z'], corners: ['Aa', 'Ab', 'E'], adj: ['F', 'Ja', 'Jb', 'Ra', 'Rb', 'T'],
  diag: ['Na', 'Nb', 'V', 'Y'], g: ['Ga', 'Gb', 'Gc', 'Gd'],
};
const OLL_2LOOK = new Set([21, 22, 23, 24, 25, 26, 27]);
const PLL_2LOOK = new Set(['Aa', 'E', 'Ua', 'Ub', 'H', 'Z']);
const groupOf = (map, key) => Object.keys(map).find((g) => map[g].includes(key));

export const SETS = {
  cross: { id: 'cross', mode: 'cross', zh: '十字', en: 'Cross', prefix: 'Cross', view: [-35, 30], cases: [] },
  f2l: { id: 'f2l', mode: 'f2l', zh: 'F2L', en: 'First Two Layers', prefix: 'F2L', view: [-40, 28], cases: [] },
  oll: { id: 'oll', mode: 'oll', zh: 'OLL', en: 'Orient Last Layer', prefix: 'OLL', view: [-28, 38], cases: [] },
  pll: { id: 'pll', mode: 'pll', zh: 'PLL', en: 'Permute Last Layer', prefix: 'PLL', view: [-28, 38], cases: [] },
};

for (const c of CROSS) {
  SETS.cross.cases.push({
    set: 'cross', key: String(c.n), label: 'Cross ' + c.n, alg: c.alg, group: c.group,
    zh: `白綠邊在 ${c.edge}，白色朝${FZ[c.white]}`, en: `White-green edge at ${c.edge}, white faces ${FE[c.white]}`,
  });
}
for (const c of F2L) {
  const cs = c.corner === 'DFR', es = c.edge === 'FR';
  SETS.f2l.cases.push({
    set: 'f2l', key: String(c.n), label: 'F2L ' + c.n, alg: c.alg, group: c.group,
    zh: `角塊在 ${c.corner}${cs ? '（槽內）' : ''}，白色朝${FZ[c.white]}；邊塊在 ${c.edge}${es ? '（槽內）' : ''}，前色（綠）朝${FZ[c.front]}`,
    en: `Corner at ${c.corner}${cs ? ' (in slot)' : ''}, white faces ${FE[c.white]}; edge at ${c.edge}${es ? ' (in slot)' : ''}, its front colour (green) faces ${FE[c.front]}`,
  });
}
for (let n = 1; n <= 57; n++) {
  SETS.oll.cases.push({ set: 'oll', key: String(n), label: 'OLL ' + n, alg: OLL[n], group: groupOf(OLL_GROUP, n), twoLook: OLL_2LOOK.has(n) });
}
for (const name of Object.keys(PLL)) {
  SETS.pll.cases.push({ set: 'pll', key: name, label: name + ' perm', short: name, alg: PLL[name], group: groupOf(PLL_GROUP, name), twoLook: PLL_2LOOK.has(name) });
}
for (const s of Object.values(SETS)) for (const c of s.cases) c.id = s.id + ':' + c.key;
export const groupName = (set, id) => GROUPS[set].find((g) => g.id === id);

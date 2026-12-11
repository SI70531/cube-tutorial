import { CubeView, MODES, GRAY } from './cube3d.js';
import { Cube, caseCube, invertAlg, parseAlg, FACE_COLOR } from './cube-core.js';
import { SETS, GROUPS, groupName } from './data.js';
import { PLL } from './algs-oll-pll.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const B = (zh, en, inline) => `<span class="bi${inline ? ' inline' : ''}"><span class="zh">${zh}</span><span class="en">${en}</span></span>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

/* ------------------------------------------------------------------ settings */
const root = document.documentElement;
const LANGS = [['both', '中＋EN'], ['zh', '中'], ['en', 'EN']];
const THEMES = [['auto', '◐'], ['light', '☀'], ['dark', '☾']];
let lang = store.get('cfop.lang', 'both'), theme = store.get('cfop.theme', 'auto');
const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
function applySettings() {
  root.dataset.lang = lang;
  root.dataset.eff = theme === 'auto' ? (mq && mq.matches ? 'light' : 'dark') : theme;
  $('#langBtn').textContent = LANGS.find((l) => l[0] === lang)[1];
  $('#themeBtn').textContent = THEMES.find((t) => t[0] === theme)[1];
}
$('#langBtn').onclick = () => { lang = LANGS[(LANGS.findIndex((l) => l[0] === lang) + 1) % 3][0]; store.set('cfop.lang', lang); applySettings(); };
$('#themeBtn').onclick = () => { theme = THEMES[(THEMES.findIndex((t) => t[0] === theme) + 1) % 3][0]; store.set('cfop.theme', theme); applySettings(); };
if (mq) mq.addEventListener('change', applySettings);
applySettings();

/* ------------------------------------------------------------------ learned progress */
let learned = store.get('cfop.learned', {});
const isLearned = (id) => !!learned[id];
function setLearned(id, v) { if (v) learned[id] = 1; else delete learned[id]; store.set('cfop.learned', learned); }

/* ------------------------------------------------------------------ count-up numbers */
function countTo(el, to, ms = 1500) {
  const from = 0, t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ------------------------------------------------------------------ reveal on scroll (replays when scrolled back) */
const revObs = new IntersectionObserver((es) => {
  for (const e of es) {
    if (e.isIntersecting) { clearTimeout(e.target._out); e.target.classList.add('in'); $$('[data-count-to]', e.target).forEach((n) => { if (!n._done) { n._done = 1; countTo(n, +n.dataset.countTo); } }); }
    else { e.target._out = setTimeout(() => { e.target.classList.remove('in'); $$('[data-count-to]', e.target).forEach((n) => { n._done = 0; }); }, 100); }
  }
}, { threshold: 0.12 });
function watchReveal(scope = document) { $$('.reveal', scope).forEach((el, i) => { el.style.setProperty('--d', (i % 6) * 70 + 'ms'); revObs.observe(el); }); }

/* ------------------------------------------------------------------ 3D helpers */
// Stand-in used when WebGL is unavailable, so the rest of the page keeps working.
class NullView {
  constructor(canvas) { this.cube = new Cube(); this.autoSpin = false; const w = canvas.parentElement; if (w) w.insertAdjacentHTML('beforeend', '<div class="hint" style="left:50%;top:45%;bottom:auto;transform:translateX(-50%)">讀不到 · WebGL 無法使用 / WebGL unavailable</div>'); }
  move() { return Promise.resolve(); } setCube(c) { this.cube = c; } syncFromModel() {} requestRender() {} resize() {} setColorMode() {} setView() {}
}
const makeView = (canvas, opts) => { try { return new CubeView(canvas, opts); } catch (e) { return new NullView(canvas); } };
const baseCache = new Map();
// Cross cases are drawn with white on top (whole cube turned z2), so their base state is built from the turned solved cube.
const caseBase = (c) => { let b = baseCache.get(c.id); if (!b) { b = c.set === 'cross' ? new Cube().apply('z2').apply(invertAlg(c.alg)) : caseCube(c.alg); baseCache.set(c.id, b); } return b; };
const thumbCache = new Map();
let thumbView = null;
function thumbFor(c) {
  let url = thumbCache.get(c.id); if (url) return url;
  if (!thumbView) thumbView = new CubeView(document.createElement('canvas'), { preserve: true, observe: false, pixelRatio: 1 });
  const S = SETS[c.set];
  thumbView.setCube(caseBase(c).clone()); thumbView.setColorMode(MODES[S.mode]); thumbView.setView(S.view[0], S.view[1]);
  url = thumbView.snapshot(320, 320); thumbCache.set(c.id, url); return url;
}
const thumbQueue = []; let thumbBusy = false;
function queueThumb(img, c) {
  thumbQueue.push([img, c]);
  if (!thumbBusy) { thumbBusy = true; setTimeout(pumpThumbs, 0); }
}
function pumpThumbs() {
  const job = thumbQueue.shift();
  if (!job) { thumbBusy = false; return; }
  const [img, c] = job;
  try { img.src = thumbFor(c); img.onload = () => { img.classList.add('ready'); const w = img.parentElement.querySelector('.wait'); if (w) w.remove(); }; } catch (e) { const w = img.parentElement.querySelector('.wait'); if (w) w.textContent = '讀不到 · ' + (e && e.message ? e.message : 'WebGL unavailable'); }
  setTimeout(pumpThumbs, 8);
}
const thumbObs = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting && !e.target._q) { e.target._q = 1; queueThumb(e.target.querySelector('img'), e.target._case); thumbObs.unobserve(e.target); }
}, { rootMargin: '300px' });

/* ------------------------------------------------------------------ navigation */
const NAV = [['start', '入門', 'Start'], ['cross', '十字', 'Cross'], ['f2l', '前兩層', 'F2L'], ['oll', '頂層定向', 'OLL'], ['pll', '頂層定位', 'PLL']];
$('#nav').innerHTML = NAV.map(([id, zh, en]) => `<a href="#/${id}" data-nav="${id}">${B(zh, en)}</a>`).join('');
$('#foot').innerHTML = B('以 three.js 製作。所有公式都已用魔方模擬器逐條驗證（tools/verify.mjs）。', 'Built with three.js. Every algorithm is machine-checked by a cube simulator (tools/verify.mjs).');

let current = null;
function showPage(id) {
  if (current !== id) {
    $$('.page').forEach((p) => p.classList.toggle('on', p.id === 'page-' + id));
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === id));
    current = id; window.scrollTo(0, 0);
    const pg = $('#page-' + id);
    $$('.reveal', pg).forEach((el) => { el.classList.remove('in'); $$('[data-count-to]', el).forEach((n) => { n._done = 0; n.textContent = '0'; }); });
    if (id === 'start') { startView.autoSpin = true; startView.resize(); startView.requestRender(); } else if (startView) startView.autoSpin = false;
    if (SETS[id]) refreshProgress(id);
  }
}
function route() {
  const [, page = 'start', key] = (location.hash || '#/start').split('/');
  const id = ['start', 'cross', 'f2l', 'oll', 'pll'].includes(page) ? page : 'start';
  showPage(id);
  if (SETS[id] && key) { const c = SETS[id].cases.find((x) => x.key === decodeURIComponent(key)); if (c) { openCase(c); return; } }
  closeModal();
}
window.addEventListener('hashchange', route);

/* ------------------------------------------------------------------ START PAGE */
let startView = null;
function buildStart() {
  const p = $('#page-start');
  const stat = (id, zh, en, n) => `<a class="stat" href="#/${id}"><b data-count-to="${n}">0</b><span>${B(zh, en, true)}</span></a>`;
  const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S', 'x', 'y', 'z', 'r', 'l', 'u', 'd', 'f', 'b'];
  p.innerHTML = `
  <div class="hero">
    <div class="glass heroText reveal">
      <h1>${B('CFOP <span class="accent">魔方教學</span>', 'Learn <span class="accent">CFOP</span> in 3D')}</h1>
      <p class="lead">${B('收錄 F2L 41 種、OLL 57 種、PLL 21 種全部公式，每一條都能在 3D 魔方上逐步播放、暫停、倒退，還能自己拖曳旋轉。', 'All 41 F2L, 57 OLL and 21 PLL algorithms, each playable on a 3D cube: play, pause, step back, and drag to look around.')}</p>
      <div class="stats">
        ${stat('cross', '十字', 'Cross', 11)}${stat('f2l', 'F2L', 'cases', 41)}${stat('oll', 'OLL', 'cases', 57)}${stat('pll', 'PLL', 'cases', 21)}
      </div>
      <div class="row"><a class="btn" href="#/f2l">${B('從 F2L 開始 →', 'Start with F2L →', true)}</a><a class="btn" href="#/pll">${B('直接看 PLL →', 'Jump to PLL →', true)}</a></div>
    </div>
    <div class="glass play reveal">
      <div class="canvasWrap"><canvas id="sCanvas"></canvas><div class="hint">${B('拖曳旋轉・雙擊重置', 'Drag to rotate · double-click to reset', true)}</div></div>
      <div class="algline mono" id="sAlg">&nbsp;</div>
      <div class="row">
        <div class="seg" id="sMod"><button class="on" data-m="">R</button><button data-m="'">R'</button><button data-m="2">R2</button></div>
        <button class="chip" id="sScr">${B('打亂', 'Scramble', true)}</button>
        <button class="chip" id="sRes">${B('還原', 'Reset', true)}</button>
      </div>
      <div class="nota" id="sNota" style="grid-template-columns:repeat(9,minmax(0,1fr));margin-top:0">${moves.map((m) => `<button data-mv="${m}" style="padding:6px 0"><b style="font-size:17px">${m}</b></button>`).join('')}</div>
      <div class="chips" id="sDemos"></div>
    </div>
  </div>

  <div class="steps">
    ${[['cross', '01', '十字', 'Cross', '在底面做出白色十字，邊塊對齊側面中心。', 'Build the white cross; edges match the side centres.', '11'],
      ['f2l', '02', '前兩層', 'F2L', '把角塊與邊塊配對一起插入，完成底下兩層。', 'Pair each corner with its edge and insert, finishing two layers.', '41'],
      ['oll', '03', '頂層定向', 'OLL', '不管位置，先把頂面全部翻成黃色。', 'Make the whole top face yellow, ignoring positions.', '57'],
      ['pll', '04', '頂層定位', 'PLL', '把頂層方塊移到正確位置，魔方復原。', 'Move the last-layer pieces into place to finish.', '21']]
      .map(([id, n, zh, en, dz, de, cnt], i) => `<a class="glass step reveal" href="#/${id}" style="--d:${i * 90}ms"><span class="num">STEP ${n}</span><img data-step="${id}" alt="${en}"><h3>${B(zh, en)}</h3><p>${B(dz, de)}</p><span class="count">${cnt} ${B('種情況', 'cases', true)}</span></a>`).join('')}
  </div>

  <div class="grid2">
    <div class="glass panel reveal">
      <h2>${B('公式符號怎麼讀', 'Reading the notation')}</h2>
      <ul>
        <li>${B('<b>U D F B R L</b>：上、下、前、後、右、左；單獨一個字母＝面對該面順時針轉 90°。', '<b>U D F B R L</b>: up, down, front, back, right, left. A bare letter is a clockwise 90° turn, looking at that face.')}</li>
        <li>${B('<b>\'</b> 逆時針轉 90°；<b>2</b> 轉 180°。例：R\' 、U2。', '<b>\'</b> is counter-clockwise, <b>2</b> is a half turn. E.g. R\', U2.')}</li>
        <li>${B('<b>r l u d f b</b>：連同相鄰中層一起轉（兩層）。', '<b>r l u d f b</b>: the face plus the adjacent middle layer (two layers).')}</li>
        <li>${B('<b>M E S</b>：中層。M 與 L 同向、E 與 D 同向、S 與 F 同向。', '<b>M E S</b>: middle slices. M follows L, E follows D, S follows F.')}</li>
        <li>${B('<b>x y z</b>：整顆魔方旋轉，方向與 R、U、F 相同。', '<b>x y z</b>: whole-cube rotations, in the direction of R, U, F.')}</li>
      </ul>
      <p>${B('左邊的按鈕可以直接在魔方上試每個符號。', 'Use the buttons beside the cube to try every symbol.')}</p>
    </div>
    <div class="glass panel reveal">
      <h2>${B('建議的學習順序', 'Suggested learning path')}</h2>
      <ol class="path">
        <li><div>${B('<b>十字</b>：先憑直覺，練到能在動手前規劃好。', '<b>Cross</b>: learn it intuitively, then practise planning ahead.')}</div></li>
        <li><div>${B('<b>F2L</b>：先理解「配對再插入」的直覺做法，再用 41 種情況查漏補缺。', '<b>F2L</b>: understand pair-then-insert first; use the 41 cases to fill gaps.')}</div></li>
        <li><div>${B('<b>OLL</b>：先學兩步法——先翻邊，再用 OLL 21–27 這 7 種十字型情況翻角；之後再補完整 57 種。', '<b>OLL</b>: start with two-look (edges first, then corners with the 7 cross cases OLL 21–27), then learn all 57.')}</div></li>
        <li><div>${B('<b>PLL</b>：先學兩步法——先調角（Aa、E），再調邊（Ua、Ub、H、Z）；之後補完整 21 種。', '<b>PLL</b>: start with two-look (corners with Aa/E, then edges with Ua/Ub/H/Z), then learn all 21.')}</div></li>
      </ol>
      <p>${B('各頁帶有「2-look」標記的就是兩步法會用到的公式。', 'Cases tagged “2-look” are the ones used by the two-look shortcut.')}</p>
    </div>
  </div>`;

  // demo chips
  const demos = [['Sexy move', "R U R' U'"], ['Sledgehammer', "R' F R F'"], ['Sune', "R U R' U R U2 R'"], ['T perm', PLL.T]];
  $('#sDemos').innerHTML = demos.map(([n, a], i) => `<button class="chip" data-demo="${i}">${n}</button>`).join('');

  // playground cube
  startView = makeView($('#sCanvas'), { interactive: true, autoSpin: true, dist: 9.4 });
  startView.setColorMode(null);
  let chain = Promise.resolve(); let mod = '';
  const run = (text, ms = 280) => { const toks = parseAlg(text); chain = chain.then(async () => { for (const t of toks) { $('#sAlg').textContent = t.text; await startView.move(t.face, t.turns, ms); } }); return chain; };
  $('#sMod').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('#sMod button').forEach((x) => x.classList.toggle('on', x === b)); mod = b.dataset.m; $$('#sNota button').forEach((x) => { x.firstElementChild.textContent = x.dataset.mv + mod; }); };
  $('#sNota').onclick = (e) => { const b = e.target.closest('button'); if (b) run(b.dataset.mv + mod, 320); };
  $('#sDemos').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const a = demos[+b.dataset.demo][1]; $('#sAlg').textContent = a; run(a, 330); };
  $('#sRes').onclick = () => { chain = chain.then(() => { startView.setCube(new Cube()); $('#sAlg').innerHTML = '&nbsp;'; }); };
  $('#sScr').onclick = () => {
    const faces = 'UDFBRL'; const seq = []; let last = '';
    while (seq.length < 22) { const f = faces[Math.floor(Math.random() * 6)]; if (f === last) continue; last = f; seq.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]); }
    chain = chain.then(async () => { startView.setCube(new Cube()); const c = startView.cube; c.apply(seq.join(' ')); startView.syncFromModel(); startView.requestRender(); $('#sAlg').textContent = '—'; });
  };

  // step thumbnails (static 3D renders)
  const ex = { cross: 'cross:2', f2l: 'f2l:11', oll: 'oll:27', pll: 'pll:T' };
  for (const img of $$('img[data-step]', p)) {
    const set = SETS[img.dataset.step]; const c = set.cases.find((x) => x.id === ex[img.dataset.step]);
    queueThumb(img, c); img.onload = () => img.classList.add('ready');
  }
  watchReveal(p);
}

/* ------------------------------------------------------------------ CASE PAGES */
const INTRO = {
  cross: {
    zh: '先做出白色十字：四個邊塊要與側面中心對齊。為了看得清楚，這裡把白色十字放在上面，公式字母依這個視角書寫（實戰常把十字放在底部，只要把公式上下顛倒——U↔D、R↔L——即可）。下面是把白綠邊放到 UF 的 11 種情況，其餘三條十字邊已就位，做完仍保持不動。實戰中通常在觀察階段就規劃好整個十字。',
    en: 'Build the white cross with each edge matching its side centre. For clarity the white cross is drawn on top and the letters follow that view (many cubers keep the cross on the bottom: just swap U↔D and R↔L). These are the 11 situations for placing the white-green edge at UF while the other three cross edges stay put. In real solves you plan the whole cross during inspection.',
    legend: [[GRAY, '不屬於十字的方塊', 'Pieces outside the cross']],
  },
  f2l: {
    zh: '把底層角塊與它對應的中層邊塊配成一對，再一起插入槽中，共 4 對。這裡是右前槽（FR）的全部 41 種情況；其他槽請把整顆魔方轉過去（y 旋轉）或用鏡像。十字與其餘三對都已完成，公式做完仍保持。編號是本站依分組自訂的；公式是經模擬器驗證的短解，同一情況還有很多其他解法。',
    en: 'Pair a bottom corner with its middle-layer edge and insert them together; there are four pairs. These are all 41 cases for the front-right slot; for other slots rotate the cube (y) or mirror the algorithm. The cross and the other three pairs are done and stay done. Numbering is this site’s own (sorted by group); each algorithm is a short, simulator-verified solution, and many other solutions exist for every case.',
    legend: [[GRAY, '頂層（尚未處理）', 'Last layer (not solved yet)']],
  },
  oll: {
    zh: '不管位置，先把頂面全部翻成黃色。共 57 種情況，依黃色圖形分組。圖中黃色＝已朝上，灰色＝還沒翻好；下面兩層已完成。圖是公式執行「前」的狀態，按播放就會看到它被解開。',
    en: 'Ignore positions and turn the whole top face yellow. 57 cases, grouped by the shape of the yellow pieces. Yellow means already facing up, grey means not yet; the bottom two layers are solved. The picture is the state before the algorithm; press play to watch it solve.',
    legend: [['#ffd500', '黃色（已朝上／朝側）', 'Yellow stickers'], [GRAY, '其他顏色', 'Other colours']],
  },
  pll: {
    zh: '頂面已全黃，用 21 種公式把頂層的角與邊移到正確位置，完成魔方。圖中顯示完整顏色。公式前後可能需要先轉 U（AUF）來對齊。',
    en: 'The top is all yellow; these 21 algorithms move the last-layer corners and edges into place and finish the cube. Full colours are shown. You may need a U turn (AUF) before or after the algorithm to line things up.',
    legend: [],
  },
};
const filters = {};
const orderedCases = (setId) => GROUPS[setId].flatMap((g) => SETS[setId].cases.filter((c) => c.group === g.id));

function buildSet(setId) {
  const S = SETS[setId], I = INTRO[setId], p = $('#page-' + setId);
  filters[setId] = { q: '', group: 'all', learned: 'all' };
  const legend = I.legend.map(([c, zh, en]) => `<span><i style="background:${c}"></i>${B(zh, en, true)}</span>`).join('');
  p.innerHTML = `
  <div class="pageHead glass reveal">
    <div>
      <h1>${B(S.zh, S.en)}</h1>
      <p>${B(I.zh, I.en)}</p>
      <div class="legend">${legend}</div>
    </div>
    <div class="prog"><div>${B('已學會', 'Learned', true)}</div><b data-prog>0</b><span class="mono"> / ${S.cases.length}</span><div class="bar"><i data-bar></i></div></div>
  </div>
  <div class="toolbar glass reveal">
    <label class="search"><span>⌕</span><input type="search" data-q placeholder="搜尋編號、名稱或公式 / Search number, name or moves" autocomplete="off"></label>
    <div class="chips" data-groups></div>
    <div class="seg" data-learned><button data-v="all" class="on">${B('全部', 'All', true)}</button><button data-v="todo">${B('未學', 'To learn', true)}</button><button data-v="done">${B('已學', 'Done', true)}</button></div>
    <span class="count" data-count></span>
  </div>
  <div class="cards" data-cards></div>`;
  const chips = [`<button class="chip on" data-g="all">${B('全部', 'All', true)}</button>`];
  if (setId === 'oll' || setId === 'pll') chips.push(`<button class="chip" data-g="2look">2-look</button>`);
  for (const g of GROUPS[setId]) chips.push(`<button class="chip" data-g="${g.id}">${B(g.zh, g.en, true)}</button>`);
  $('[data-groups]', p).innerHTML = chips.join('');
  $('[data-q]', p).addEventListener('input', (e) => { filters[setId].q = e.target.value; renderCards(setId); });
  $('[data-groups]', p).addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; filters[setId].group = b.dataset.g; $$('[data-g]', p).forEach((x) => x.classList.toggle('on', x === b)); renderCards(setId); });
  $('[data-learned]', p).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; filters[setId].learned = b.dataset.v; $$('[data-v]', p).forEach((x) => x.classList.toggle('on', x === b)); renderCards(setId); });
  $('[data-cards]', p).addEventListener('click', (e) => {
    const t = e.target.closest('.tick'); const card = e.target.closest('.card'); if (!card) return;
    if (t) { e.stopPropagation(); const id = card.dataset.id; const v = !isLearned(id); setLearned(id, v); card.classList.toggle('done', v); refreshProgress(setId); if (filters[setId].learned !== 'all') renderCards(setId); return; }
    location.hash = `#/${setId}/${encodeURIComponent(card._case.key)}`;
  });
  $('[data-cards]', p).addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); e.target.click(); } });
  renderCards(setId); watchReveal(p);
}
const norm = (s) => String(s).toLowerCase().replace(/[’‵′]/g, "'").replace(/\s+/g, ' ').trim();
function matches(c, f) {
  if (f.group === '2look') { if (!c.twoLook) return false; } else if (f.group !== 'all' && c.group !== f.group) return false;
  if (f.learned === 'done' && !isLearned(c.id)) return false;
  if (f.learned === 'todo' && isLearned(c.id)) return false;
  const q = norm(f.q); if (!q) return true;
  const g = groupName(c.set, c.group);
  const hay = norm([c.label, c.key, c.short || '', g ? g.zh + ' ' + g.en : '', c.zh || '', c.en || '', c.alg].join(' '));
  return q.split(' ').every((w) => hay.includes(w));
}
function renderCards(setId) {
  const S = SETS[setId], p = $('#page-' + setId), f = filters[setId], box = $('[data-cards]', p);
  let html = '', shown = 0, i = 0;
  for (const g of GROUPS[setId]) {
    const list = S.cases.filter((c) => c.group === g.id && matches(c, f)); if (!list.length) continue;
    html += `<div class="groupHead">${B(g.zh, g.en, true).replace('class="bi inline"', 'class="bi inline"')}<small>${list.length}</small></div>`;
    for (const c of list) {
      shown++;
      html += `<article class="card glass${isLearned(c.id) ? ' done' : ''}" data-id="${esc(c.id)}" tabindex="0" style="--d:${Math.min(i++, 24) * 28}ms"><button class="tick" title="${isLearned(c.id) ? 'Learned' : 'Mark as learned'}" aria-label="Mark as learned">✓</button><div class="thumb"><span class="wait">讀取中…</span><img alt="${esc(c.label)}"></div><div class="cardTitle"><span>${esc(c.label)}</span>${c.twoLook ? '<span class="tag">2-look</span>' : ''}</div><code>${esc(c.alg)}</code></article>`;
    }
  }
  box.innerHTML = html || `<div class="empty">${B('沒有符合的情況', 'No matching cases')}</div>`;
  $('[data-count]', p).textContent = `${shown} / ${S.cases.length}`;
  $$('.card', box).forEach((card) => { card._case = S.cases.find((c) => c.id === card.dataset.id); const hit = thumbCache.get(card._case.id); if (hit) { const img = card.querySelector('img'); img.src = hit; img.classList.add('ready'); card.querySelector('.wait').remove(); } else thumbObs.observe(card); });
}
function refreshProgress(setId) {
  const S = SETS[setId], p = $('#page-' + setId); if (!p || !$('[data-prog]', p)) return;
  const n = S.cases.filter((c) => isLearned(c.id)).length;
  countTo($('[data-prog]', p), n, 1500);
  const bar = $('[data-bar]', p); bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; requestAnimationFrame(() => { bar.style.width = (100 * n / S.cases.length) + '%'; });
}

/* ------------------------------------------------------------------ MODAL PLAYER */
let pv = null; // modal CubeView
const P = { c: null, tokens: [], i: 0, playing: false, busy: false, speed: 1, loop: true, sess: 0 };
const dur = (t) => (t.turns === 2 || t.turns === -2 ? 560 : 400) / P.speed;
const modal = $('#modal');
function ensureView() { if (!pv) { pv = makeView($('#mCanvas'), { interactive: true, dist: 9.8 }); } return pv; }
function updateUI() {
  $$('.tok', $('#mInfo')).forEach((b, k) => { b.classList.toggle('done', k < P.i); b.classList.toggle('cur', k === P.i); });
  $('#cPlay').textContent = P.playing ? '❚❚' : '▶';
  $('#cLoop').classList.toggle('on', P.loop);
}
async function waitIdle() { while (P.busy) await sleep(16); }
function gotoStep(i) { P.i = i; const c = caseBase(P.c).clone(); for (let k = 0; k < i; k++) c.applyMove(P.tokens[k].face, P.tokens[k].turns); pv.setCube(c); updateUI(); }
async function stepFwd() {
  if (P.busy || P.i >= P.tokens.length) return false;
  P.busy = true; const my = P.sess; const t = P.tokens[P.i];
  await pv.move(t.face, t.turns, dur(t));
  if (my === P.sess) { P.i++; updateUI(); }
  P.busy = false; return true;
}
async function stepBack() {
  await waitIdle(); if (P.i <= 0) return; P.busy = true; const my = P.sess; const t = P.tokens[P.i - 1];
  await pv.move(t.face, -t.turns, dur(t));
  if (my === P.sess) { P.i--; updateUI(); }
  P.busy = false;
}
async function play() {
  if (P.playing) return; P.playing = true; const my = P.sess; updateUI();
  while (P.playing && my === P.sess) {
    if (P.i >= P.tokens.length) {
      await sleep(1200 / P.speed); if (!P.playing || my !== P.sess) break;
      if (P.loop) { gotoStep(0); await sleep(800 / P.speed); } else { P.playing = false; break; }
    } else { await stepFwd(); await sleep(50 / P.speed); }
  }
  if (my === P.sess) updateUI();
}
const pause = () => { P.playing = false; updateUI(); };

function diagram(c) {
  const cube = caseBase(c), f = cube.facelets();
  const cell = 24, gap = 2, strip = 9, pad = 5, g = cell + gap, off = pad + strip + gap + 2;
  const size = off * 2 + g * 3 - gap;
  const col = (letter) => (c.set === 'oll' ? (letter === 'U' ? FACE_COLOR.U : GRAY) : FACE_COLOR[letter]);
  let out = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="top view">`;
  let k = 0; const R = (x, y, w, h, letter, rx = 4) => { out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${col(letter)}" stroke="rgba(0,0,0,.45)" stroke-width="1" style="--d:${(k++) * 22}ms"/>`; };
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    R(off + (x + 1) * g, off + (z + 1) * g, cell, cell, f.get(`${x},1,${z}|0,1,0`));
    if (z === 1) R(off + (x + 1) * g, off + 3 * g - gap + gap + 0, cell, strip, f.get(`${x},1,1|0,0,1`), 3);
    if (z === -1) R(off + (x + 1) * g, off - gap - strip, cell, strip, f.get(`${x},1,-1|0,0,-1`), 3);
    if (x === 1) R(off + 3 * g - gap + gap, off + (z + 1) * g, strip, cell, f.get(`1,1,${z}|1,0,0`), 3);
    if (x === -1) R(off - gap - strip, off + (z + 1) * g, strip, cell, f.get(`-1,1,${z}|-1,0,0`), 3);
  }
  return out + '</svg>';
}

function openCase(c) {
  const S = SETS[c.set]; const v = ensureView();
  P.sess++; P.playing = false; P.busy = false; P.c = c; P.tokens = parseAlg(c.alg); P.i = 0;
  modal.classList.add('on'); document.body.style.overflow = 'hidden';
  const g = groupName(c.set, c.group);
  const moveCount = P.tokens.filter((t) => !'xyz'.includes(t.face)).length;
  const order = orderedCases(c.set), idx = order.findIndex((x) => x.id === c.id);
  const prev = order[(idx - 1 + order.length) % order.length], next = order[(idx + 1) % order.length];
  const descLine = c.zh ? `<p class="desc">${B(c.zh, c.en)}</p>` : '';
  const legendLine = c.set === 'oll' ? B('灰色＝不是黃色的貼紙；下兩層已完成。', 'Grey = non-yellow stickers; the bottom two layers are solved.')
    : c.set === 'pll' ? B('頂面已全黃；顏色為真實顏色。可能需要 AUF（先轉 U 對齊）。', 'Top is all yellow; real colours shown. You may need an AUF (a U turn) first.')
      : c.set === 'f2l' ? B('灰色＝頂層（尚未處理）；十字與其他三對已完成。', 'Grey = last layer (not solved); the cross and the other three pairs are done.')
        : B('灰色＝不屬於十字的方塊；其他三條十字邊已就位。', 'Grey = pieces outside the cross; the other three cross edges are in place.');
  $('#mInfo').innerHTML = `
    <div class="row2"><span class="badge">${B(g.zh, g.en, true)}</span>${c.twoLook ? '<span class="badge" style="border-color:var(--accent);color:var(--accent)">2-look</span>' : ''}<span class="badge mono">${moveCount} ${B('步', 'moves', true)}</span></div>
    <h2>${esc(c.label)}</h2>
    ${descLine}
    <div class="algbox" id="mAlg">${P.tokens.map((t, k) => `<button class="tok" data-k="${k}">${esc(t.text)}</button>`).join('')}</div>
    <div class="row2"><button class="btn" id="mCopy">${B('複製公式', 'Copy', true)}</button><button class="btn${isLearned(c.id) ? ' on' : ''}" id="mLearn">${isLearned(c.id) ? B('✓ 已學會', '✓ Learned', true) : B('標記為已學會', 'Mark as learned', true)}</button></div>
    ${c.set === 'oll' || c.set === 'pll' ? `<div class="infoRow"><div class="diagram" aria-hidden="true">${diagram(c)}</div><p class="desc" style="font-size:14.5px">${B('俯視圖：中間是頂面，四周細條是側面貼紙（下方＝前面）。', 'Top view: the centre is the top face, the strips are the side stickers (bottom = front).')}<br>${legendLine}</p></div>` : `<p class="desc" style="font-size:14.5px">${legendLine}</p>`}
    <div class="nav2"><button class="btn" id="mPrev">← ${esc(prev.label)}</button><button class="btn" id="mNext">${esc(next.label)} →</button></div>`;
  $('[data-hint]', modal).innerHTML = B('拖曳旋轉・雙擊重置', 'Drag to rotate · double-click to reset', true);
  $('#mAlg').onclick = (e) => { const b = e.target.closest('.tok'); if (!b) return; pause(); waitIdle().then(() => gotoStep(+b.dataset.k + 1)); };
  $('#mCopy').onclick = async (e) => { try { await navigator.clipboard.writeText(c.alg); e.currentTarget.innerHTML = B('已複製 ✓', 'Copied ✓', true); setTimeout(() => { $('#mCopy').innerHTML = B('複製公式', 'Copy', true); }, 1400); } catch { e.currentTarget.innerHTML = B('讀不到剪貼簿', 'Clipboard unavailable', true); } };
  $('#mLearn').onclick = () => { const val = !isLearned(c.id); setLearned(c.id, val); $('#mLearn').classList.toggle('on', val); $('#mLearn').innerHTML = val ? B('✓ 已學會', '✓ Learned', true) : B('標記為已學會', 'Mark as learned', true); const card = $(`.card[data-id="${CSS.escape(c.id)}"]`); if (card) card.classList.toggle('done', val); refreshProgress(c.set); };
  $('#mPrev').onclick = () => { location.hash = `#/${c.set}/${encodeURIComponent(prev.key)}`; };
  $('#mNext').onclick = () => { location.hash = `#/${c.set}/${encodeURIComponent(next.key)}`; };
  v.resize(); v.setColorMode(MODES[S.mode]); v.setView(S.view[0], S.view[1]); v.setCube(caseBase(c).clone());
  updateUI();
  const my = P.sess; setTimeout(() => { if (my === P.sess) play(); }, 900);
}
function closeModal() {
  if (!modal.classList.contains('on')) return;
  P.sess++; P.playing = false; P.busy = false; modal.classList.remove('on'); document.body.style.overflow = '';
}
$('#mClose').onclick = () => { location.hash = '#/' + (current || 'start'); };
$('#scrim').onclick = () => { location.hash = '#/' + (current || 'start'); };
$('#cPlay').onclick = () => { P.playing ? pause() : (P.i >= P.tokens.length ? (gotoStep(0), play()) : play()); };
$('#cFwd').onclick = async () => { pause(); await waitIdle(); stepFwd(); };
$('#cBack').onclick = async () => { pause(); await stepBack(); };
$('#cRestart').onclick = async () => { pause(); await waitIdle(); gotoStep(0); };
$('#cSpeed').onchange = (e) => { P.speed = +e.target.value; };
$('#cLoop').onclick = () => { P.loop = !P.loop; updateUI(); };
window.addEventListener('keydown', (e) => {
  if (!modal.classList.contains('on')) return;
  if (e.key === 'Escape') $('#mClose').click();
  else if (e.key === 'ArrowRight') { if (e.shiftKey) $('#mNext').click(); else $('#cFwd').click(); }
  else if (e.key === 'ArrowLeft') { if (e.shiftKey) $('#mPrev').click(); else $('#cBack').click(); }
  else if (e.key === ' ') { e.preventDefault(); $('#cPlay').click(); }
});

/* ------------------------------------------------------------------ boot */
buildStart();
for (const id of ['cross', 'f2l', 'oll', 'pll']) buildSet(id);
route();

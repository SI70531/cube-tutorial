import { CubeView, MODES, GRAY } from './cube3d.js';
import { Cube, caseCube, invertAlg, parseAlg, FACE_COLOR } from './cube-core.js';
import { SETS, GROUPS, groupName } from './data.js';
import { PLL } from './algs-oll-pll.js';
import { GRIP, STAGE_GRIP, fingerFor } from './fingers.js';
import { solveCFOP } from './solver.js';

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

/* ------------------------------------------------------------------ the giant move letter behind a cube */
function showBig(el, text) {
  if (!el || el.textContent === text) return;
  el.textContent = text; el.classList.remove('swap'); void el.offsetWidth; if (text) el.classList.add('swap');
}
/* ------------------------------------------------------------------ grip and finger hints */
const pair = (a) => B(a[0], a[1], true);
function fingerHTML(text, kind) {
  const f = fingerFor(text); const sg = STAGE_GRIP[kind];
  return `<div class="finMove">${f ? `<span class="finTok">${esc(text)}</span><span class="finTxt">${pair(f)}</span>` : `<span class="finTxt">${B('按下一步會顯示這一步要用哪隻手、哪根手指。', 'Press next to see which hand and finger turns each move.', true)}</span>`}</div>`
    + `<details class="grip"><summary>${B('怎麼握魔方、拇指放哪裡', 'How to hold the cube and where the thumbs go', true)}</summary><p>${pair(GRIP)}</p>${sg ? `<p>${pair(sg)}</p>` : ''}<p class="small">${B('指法因人而異，這是最常見的標準做法。', 'Fingertricks vary between cubers: this is the common standard approach.', true)}</p></details>`;
}
const ICON = {
  play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.5l11 6.5-11 6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4.5" y="3.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="11.5" y="3.5" width="4" height="13" rx="1" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 4l-7 6 7 6z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l7 6-7 6z" fill="currentColor"/></svg>',
  first: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 4v12M16 4l-8 6 8 6z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  again: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10a6 6 0 1 1-2-4.5M16 3v4h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  tick: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 11l3.5 3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
const NO_GL = B('這個瀏覽器無法顯示 3D 魔方（WebGL 無法使用）。', 'This browser can’t show the 3D cube (WebGL is unavailable).');

/* ------------------------------------------------------------------ 3D helpers */
// Stand-in used when WebGL is unavailable, so the rest of the page keeps working.
class NullView {
  constructor(canvas) { this.cube = new Cube(); this.autoSpin = false; const w = canvas.parentElement; if (w) w.insertAdjacentHTML('beforeend', `<div class="hint" style="left:20px;right:20px;top:40%;bottom:auto;text-align:center">${NO_GL}</div>`); }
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
  try { img.src = thumbFor(c); img.onload = () => { img.classList.add('ready'); const w = img.parentElement.querySelector('.wait'); if (w) w.remove(); }; } catch (e) { const w = img.parentElement.querySelector('.wait'); if (w) w.textContent = 'WebGL 無法使用 / WebGL unavailable'; }
  setTimeout(pumpThumbs, 8);
}
const thumbObs = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting && !e.target._q) { e.target._q = 1; queueThumb(e.target.querySelector('img'), e.target._case); thumbObs.unobserve(e.target); }
}, { rootMargin: '300px' });

/* ------------------------------------------------------------------ navigation */
const NAV = [['start', '入門', 'Start'], ['cross', '十字', 'Cross'], ['f2l', '前兩層', 'F2L'], ['oll', '頂層定向', 'OLL'], ['pll', '頂層定位', 'PLL']];
$('#nav').innerHTML = NAV.map(([id, zh, en], i) => `<a href="#/${id}" data-nav="${id}">${i ? `<span class="n">${i}</span>` : ''}${B(zh, en)}</a>`).join('');
$('#foot').innerHTML = B('以 three.js 製作。公式來自 <a href="https://1hrbld.tw" target="_blank" rel="noopener">1hrbld.tw</a>，並經魔方模擬器逐條驗證（tools/verify.mjs）。', 'Built with three.js. Algorithms from <a href="https://1hrbld.tw" target="_blank" rel="noopener">1hrbld.tw</a>, each checked by a cube simulator (tools/verify.mjs).');

let current = null;
function showPage(id) {
  if (current !== id) {
    $$('.page').forEach((p) => p.classList.toggle('on', p.id === 'page-' + id));
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === id));
    $$('[data-nav]').forEach((a) => { if (a.dataset.nav === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    current = id; window.scrollTo(0, 0);
    if (id === 'start') { startView.autoSpin = !solveActive; startView.resize(); startView.requestRender(); } else if (startView) { startView.autoSpin = false; pauseSolve(); }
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
let solveActive = false, pauseSolve = () => {};
function buildStart() {
  const p = $('#page-start');
  const fact = (id, n, zh, en) => `<a href="#/${id}"><b>${n}</b>${B(zh, en)}</a>`;
  const moves = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S', 'x', 'y', 'z', 'r', 'l', 'u', 'd', 'f', 'b'];
  const notes = [
    ['U D F B R L', '上、下、前、後、右、左。單獨一個字母＝面對該面順時針轉 90°。', 'Up, down, front, back, right, left. A bare letter turns that face 90° clockwise, as seen when looking at it.'],
    ["R'　R2", '加 \' 是逆時針轉 90°；加 2 是轉 180°。', "A ' means counter-clockwise; a 2 means a half turn."],
    ['r l u d f b', '小寫：連同相鄰的中層一起轉（兩層）。', 'Lower case: the face plus the middle layer next to it.'],
    ['M E S', '中層。M 與 L 同向，E 與 D 同向，S 與 F 同向。', 'Middle slices. M turns like L, E like D, S like F.'],
    ['x y z', '整顆魔方轉向，方向分別與 R、U、F 相同。', 'Turn the whole cube, in the direction of R, U and F.'],
  ];
  p.innerHTML = `
  <div class="hero">
    <div class="heroText">
      <h1>${B('用 3D 魔方學會 CFOP', 'Learn CFOP on a cube you can turn')}</h1>
      <p class="lead">${B('F2L、OLL、PLL 的全部公式都在這裡。每一條都能在魔方上一步一步播放、暫停、倒退，也能拖曳魔方換個角度看。打亂右邊的魔方後按「CFOP 解題」，就能一步一步看完整解法。', 'Every F2L, OLL and PLL algorithm, each one playable on a 3D cube: step through it, pause, go back, and drag the cube to see it from any side. Scramble the cube, press “Solve (CFOP)”, and watch a full solution step by step.')}</p>
      <div class="facts">
        ${fact('cross', 11, '十字情況', 'cross cases')}${fact('f2l', 41, 'F2L 情況', 'F2L cases')}${fact('oll', 57, 'OLL 情況', 'OLL cases')}${fact('pll', 21, 'PLL 情況', 'PLL cases')}
      </div>
      <div class="actions"><a class="btn solid" href="#/f2l">${B('從 F2L 開始', 'Start with F2L', true)}</a><a class="btn" href="#/pll">${B('直接看 PLL', 'Go to PLL', true)}</a></div>
    </div>
    <div class="play">
      <div class="canvasWrap"><span class="bigMove" id="sBig" aria-hidden="true">R</span><canvas id="sCanvas" aria-label="3D cube"></canvas><div class="hint">${B('拖曳旋轉，雙擊重設角度', 'Drag to rotate, double-click to reset', true)}</div></div>
      <div class="padRow">
        <div class="seg moves" id="sMod" role="group" aria-label="Turn"><button class="on" data-m="" aria-pressed="true">R</button><button data-m="'" aria-pressed="false">R'</button><button data-m="2" aria-pressed="false">R2</button></div>
        <div class="row2"><button class="btn" id="sScr">${B('打亂', 'Scramble', true)}</button><button class="btn" id="sRes">${B('還原', 'Reset', true)}</button><button class="btn solid" id="sSolve">${B('CFOP 解題', 'Solve (CFOP)', true)}</button></div>
      </div>
      <div class="solve" id="sPanel" hidden>
        <div class="solveHead">
          <div class="solveNow"><b id="vNow"></b><span id="vCount"></span></div>
          <div class="controls">
            <button class="ctl" id="vRestart" title="回到開頭 / Restart" aria-label="Restart">${ICON.first}</button>
            <button class="ctl" id="vBack" title="上一步 / Step back" aria-label="Step back">${ICON.prev}</button>
            <button class="ctl big" id="vPlay" title="播放這一階段，播完自動停 / Play this stage, then stop" aria-label="Play this stage"></button>
            <button class="ctl" id="vFwd" title="下一步 / Step forward" aria-label="Step forward">${ICON.next}</button>
            <label class="speed"><span class="vh">Speed</span><select class="sel" id="vSpeed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.6">1.6×</option><option value="2.5">2.5×</option><option value="4">4×</option></select></label>
            <button class="btn" id="vAll" title="不停連續播放到結束 / Play straight through">${B('連續播放', 'Play all', true)}</button>
            <button class="btn" id="vClose" title="關閉 / Close">${B('關閉', 'Close', true)}</button>
          </div>
        </div>
        <div class="finger" id="vFin"></div>
        <div class="sStages" id="sStages"></div>
      </div>
      <div class="pad" id="sNota">${moves.map((m) => `<button class="key" data-mv="${m}">${m}</button>`).join('')}</div>
      <div class="demos"><span>${B('試試看', 'Try', true)}</span><span id="sDemos" class="row2"></span></div>
    </div>
  </div>

  <div class="track">
    ${[['cross', '十字', 'Cross', '在底面做出白色十字，四個邊塊對齊側面中心。', 'Build the white cross, each edge lined up with its side centre.', 11],
      ['f2l', '前兩層', 'F2L', '把角塊和邊塊配成一對再一起插入，完成下面兩層。', 'Pair each corner with its edge and insert them together to finish two layers.', 41],
      ['oll', '頂層定向', 'OLL', '先不管位置，把頂面全部翻成黃色。', 'Turn the whole top face yellow, ignoring where pieces go.', 57],
      ['pll', '頂層定位', 'PLL', '把頂層方塊移到正確位置，魔方就完成了。', 'Move the top-layer pieces into place to finish the cube.', 21]]
      .map(([id, zh, en, dz, de, cnt], i) => `<a class="stepItem" href="#/${id}"><span class="n">${i + 1}</span><h3>${B(zh, en)}</h3><span class="cnt">${B(`${cnt} 種情況`, `${cnt} cases`, true)}</span><img data-step="${id}" alt=""><p>${B(dz, de)}</p></a>`).join('')}
  </div>

  <div class="twoCol">
    <section>
      <h2>${B('公式符號怎麼讀', 'Reading the notation')}</h2>
      <ul class="notes">${notes.map(([s, zh, en]) => `<li><span class="sym">${s}</span><span>${B(zh, en)}</span></li>`).join('')}</ul>
      <p>${B('上方的按鍵可以直接在魔方上試每個符號。', 'Use the keys above the cube to try each symbol.')}</p>
    </section>
    <section>
      <h2>${B('建議的學習順序', 'Suggested order')}</h2>
      <ol class="path">
        <li><div>${B('<b>十字</b>：先憑直覺做，再練到動手前就能規劃好。', '<b>Cross</b>: solve it by intuition first, then practise planning it before you start.')}</div></li>
        <li><div>${B('<b>F2L</b>：先理解「配對再插入」，再用 41 種情況補足不熟的。', '<b>F2L</b>: understand pair-then-insert first, then use the 41 cases to fill the gaps.')}</div></li>
        <li><div>${B('<b>OLL</b>：先學兩步法，先翻邊，再用 OLL 21–27 的 7 種情況翻角；之後再學完整的 57 種。', '<b>OLL</b>: start with two-look. Flip the edges, then the corners with the 7 cases OLL 21–27. Learn all 57 later.')}</div></li>
        <li><div>${B('<b>PLL</b>：先學兩步法，先換角（Aa、E），再換邊（Ua、Ub、H、Z）；之後再學完整的 21 種。', '<b>PLL</b>: start with two-look. Corners with Aa and E, then edges with Ua, Ub, H and Z. Learn all 21 later.')}</div></li>
      </ol>
      <p>${B('各頁標有「2-look」的，就是兩步法要用的公式。', 'Cases tagged “2-look” are the ones the two-look method uses.')}</p>
    </section>
  </div>`;

  // demo algorithms
  const demos = [['Sexy move', "R U R' U'"], ['Sledgehammer', "R' F R F'"], ['Sune', "R U R' U R U2 R'"], ['T perm', PLL.T]];
  $('#sDemos').innerHTML = demos.map(([n], i) => `<button class="textBtn" data-demo="${i}">${n}</button>`).join('');

  // playground cube
  startView = makeView($('#sCanvas'), { interactive: true, autoSpin: true, dist: 9.4 });
  startView.setColorMode(null);
  const big = $('#sBig');
  let chain = Promise.resolve(); let mod = '';
  const run = (text, ms = 280) => { exitSolve(); const toks = parseAlg(text); chain = chain.then(async () => { for (const t of toks) { showBig(big, t.text); await startView.move(t.face, t.turns, ms); } }); return chain; };
  $('#sMod').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#sMod button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    mod = b.dataset.m; $$('#sNota button').forEach((x) => { x.textContent = x.dataset.mv + mod; });
  };
  $('#sNota').onclick = (e) => { const b = e.target.closest('button'); if (b) run(b.dataset.mv + mod, 320); };
  $('#sDemos').onclick = (e) => { const b = e.target.closest('button'); if (b) run(demos[+b.dataset.demo][1], 330); };
  $('#sRes').onclick = () => { exitSolve(); chain = chain.then(() => { startView.setCube(new Cube()); showBig(big, 'R'); }); };
  $('#sScr').onclick = () => {
    exitSolve();
    const faces = 'UDFBRL'; const seq = []; let last = '';
    while (seq.length < 22) { const f = faces[Math.floor(Math.random() * 6)]; if (f === last) continue; last = f; seq.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]); }
    chain = chain.then(async () => { startView.setCube(new Cube()); startView.cube.apply(seq.join(' ')); startView.syncFromModel(); startView.requestRender(); showBig(big, '?'); });
  };

  /* ---- CFOP solve player: scramble -> press Solve -> Cross, F2L x4, OLL, PLL played step by step */
  const SV = { base: null, flat: [], stages: [], i: 0, playing: false, busy: false, sess: 0, shown: -2 };
  const svDur = (t) => (t.turns === 2 ? 520 : 370) / +$('#vSpeed').value;
  const stageAt = (i) => SV.stages.findIndex((s) => i >= s.from && i < s.to);
  const caseLink = (set, key, label) => `<a class="tag" href="#/${set}/${encodeURIComponent(key)}" title="${esc(label)}">${esc(label)}</a>`;
  function stageName(s) {
    switch (s.kind) {
      case 'orient': return [B('調整方向', 'Re-orient', true), ''];
      case 'cross': return [B('十字', 'Cross', true), ''];
      case 'f2l': return [B(`F2L 第 ${s.pair} 對`, `F2L pair ${s.pair}`, true), s.n ? caseLink('f2l', s.n, 'F2L #' + s.n) + `<span class="slot">${s.slot}</span>` : `<span class="slot">${s.slot}</span>`];
      case 'oll': return [B('OLL 頂面全黃', 'OLL · yellow top', true), s.n ? caseLink('oll', s.n, 'OLL #' + s.n) : ''];
      default: return [B('PLL 頂層定位', 'PLL · permute', true), s.name ? caseLink('pll', s.name, s.name + ' perm') : ''];
    }
  }
  const skipText = (s) => (s.kind === 'f2l' ? B('已在正確位置', 'Already in place', true) : s.kind === 'cross' ? B('十字已完成', 'Cross already done', true) : B('不需要，跳過', 'Not needed, skipped', true));
  function renderSolve() {
    $('#sStages').innerHTML = SV.stages.map((s, si) => {
      const [name, chips] = stageName(s);
      const body = s.moves.length ? s.moves.map((m, k) => `<button class="tok" data-i="${s.from + k}">${esc(m)}</button>`).join('') : `<span class="skip">${skipText(s)}</span>`;
      return `<div class="srow" data-s="${si}"><div class="sname">${name}${chips}<small>${s.moves.length || ''}</small></div><div class="stoks">${body}</div></div>`;
    }).join('');
  }
  const VIEW_FOR = (s) => (s.kind === 'cross' ? [-35, -34] : s.kind === 'f2l' ? [-35 + 90 * ['FR', 'FL', 'BL', 'BR'].indexOf(s.slot), 30] : s.kind === 'oll' || s.kind === 'pll' ? [-35, 40] : null);
  let viewTok = 0;
  function tweenView(yawDeg, pitchDeg, ms = 850) {
    if (!startView || startView.yaw === undefined) return;
    const y0 = startView.yaw, p0 = startView.pitch, y1 = yawDeg * Math.PI / 180, p1 = pitchDeg * Math.PI / 180;
    const dy = ((((y1 - y0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const t0 = performance.now(), my = ++viewTok;
    const step = (now) => {
      if (my !== viewTok) return; const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      startView.yaw = y0 + dy * e; startView.pitch = p0 + (p1 - p0) * e; startView.applyView(); startView.requestRender();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function svUI() {
    const n = SV.flat.length, i = SV.i, cur = stageAt(i);
    $$('.tok', $('#sStages')).forEach((b) => { const k = +b.dataset.i; b.classList.toggle('done', k < i); b.classList.toggle('cur', k === i); });
    $$('.srow', $('#sStages')).forEach((r) => {
      const s = SV.stages[+r.dataset.s]; const isCur = s.from <= i && i < s.to; const past = i >= s.to && !isCur;
      r.classList.toggle('cur', isCur); r.classList.toggle('past', past);
      if (isCur && SV.shown !== +r.dataset.s) { const box = $('#sStages'); box.scrollTo({ top: Math.max(0, r.offsetTop - box.offsetTop - 6), behavior: 'smooth' }); }
    });
    if (cur !== -1 && cur !== SV.shown) { SV.shown = cur; const v = VIEW_FOR(SV.stages[cur]); if (v) tweenView(v[0], v[1]); }
    const done = i >= n;
    $('#vNow').innerHTML = done ? B('完成！魔方已還原', 'Solved!', true) : stageName(SV.stages[cur])[0];
    $('#vCount').textContent = `${i} / ${n}`;
    { const nx = SV.flat[Math.min(i, n - 1)]; const stg = SV.stages[done ? SV.stages.length - 1 : cur]; const key = done ? 'x' : (nx ? nx.text : '') + '|' + (stg ? stg.kind : ''); const fin = $('#vFin'); if (fin.dataset.k !== key) { fin.dataset.k = key; const open = fin.querySelector('details')?.open; fin.innerHTML = done ? '' : fingerHTML(nx ? nx.text : '', stg ? stg.kind : ''); if (open) fin.querySelector('details').open = true; } }
    $('#vPlay').innerHTML = SV.playing ? ICON.pause : done ? ICON.again : ICON.play;
    if (done) showBig(big, '✓');
  }
  function svGoto(i) {
    SV.sess++; SV.playing = false; SV.busy = false;
    const c = SV.base.clone(); for (let k = 0; k < i; k++) c.applyMove(SV.flat[k].face, SV.flat[k].turns);
    startView.setCube(c); SV.i = i; svUI();
  }
  async function svStep() {
    if (SV.busy || SV.i >= SV.flat.length) return false;
    SV.busy = true; const my = SV.sess, t = SV.flat[SV.i];
    showBig(big, t.text);
    await startView.move(t.face, t.turns, svDur(t));
    if (my === SV.sess) { SV.i++; svUI(); }
    SV.busy = false; return true;
  }
  async function svBack() {
    while (SV.busy) await sleep(16);
    if (SV.i <= 0) return; SV.busy = true; const my = SV.sess, t = SV.flat[SV.i - 1];
    await startView.move(t.face, -t.turns, svDur(t));
    if (my === SV.sess) { SV.i--; showBig(big, t.text + '’'); svUI(); }
    SV.busy = false;
  }
  async function svPlay(all = false) {
    if (SV.playing) return;
    if (SV.i >= SV.flat.length) svGoto(0);
    SV.playing = true; const my = SV.sess; svUI();
    while (SV.playing && my === SV.sess && SV.i < SV.flat.length) {
      const before = stageAt(SV.i); await svStep();
      if (my === SV.sess && SV.i < SV.flat.length && stageAt(SV.i) !== before) { if (!all) break; await sleep(650 / +$('#vSpeed').value); }
    }
    if (my === SV.sess) { SV.playing = false; svUI(); }
  }
  function exitSolve() {
    if (!solveActive) return;
    SV.sess++; SV.playing = false; SV.busy = false; solveActive = false; viewTok++;
    $('#sPanel').hidden = true; startView.autoSpin = current === 'start'; startView.requestRender();
  }
  pauseSolve = () => { SV.playing = false; };
  $('#sSolve').onclick = () => {
    chain = chain.then(() => {
      exitSolve(); startView.cancelAnim && startView.cancelAnim();
      let res;
      try { res = solveCFOP(startView.cube); } catch (e) { showBig(big, '✖'); console.error(e); return; }
      if (!res.moves.length) { showBig(big, '✓'); return; }
      let from = 0; SV.stages = res.stages.map((s) => { const o = { ...s, from, to: from + s.moves.length }; from = o.to; return o; });
      SV.flat = []; SV.stages.forEach((s) => s.moves.forEach((m) => SV.flat.push(parseAlg(m)[0])));
      SV.base = startView.cube.clone(); SV.i = 0; SV.shown = -2; SV.sess++; SV.playing = false; SV.busy = false;
      solveActive = true; startView.autoSpin = false;
      renderSolve(); $('#sPanel').hidden = false; svUI(); $('#sPanel').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };
  $('#vPlay').onclick = () => { if (SV.playing) { SV.playing = false; svUI(); } else svPlay(false); };
  $('#vAll').onclick = () => { if (SV.playing) { SV.playing = false; svUI(); } else svPlay(true); };
  $('#vFwd').onclick = () => { SV.playing = false; svStep(); };
  $('#vBack').onclick = () => { SV.playing = false; svBack(); };
  $('#vRestart').onclick = () => svGoto(0);
  $('#vClose').onclick = () => { exitSolve(); tweenView(-35, 29, 600); };
  $('#sStages').onclick = (e) => { const b = e.target.closest('.tok'); if (b) svGoto(+b.dataset.i); };

  // step thumbnails (static 3D renders)
  const ex = { cross: 'cross:2', f2l: 'f2l:11', oll: 'oll:27', pll: 'pll:T' };
  for (const img of $$('img[data-step]', p)) {
    const set = SETS[img.dataset.step]; const c = set.cases.find((x) => x.id === ex[img.dataset.step]);
    queueThumb(img, c); img.onload = () => img.classList.add('ready');
  }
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
    en: 'Pair a bottom corner with its middle-layer edge and insert them together; there are four pairs. These are all 41 cases for the front-right slot; for other slots rotate the cube (y) or mirror the algorithm. The cross and the other three pairs are done and stay done. Numbering and algorithms follow 1hrbld.tw (first algorithm listed for each case); every one is simulator-verified, and many other solutions exist.',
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
  <div class="pageHead">
    <div>
      <h1>${B(S.zh, S.en)}</h1>
      <p class="intro">${B(I.zh, I.en)}</p>
      ${legend ? `<div class="legend">${legend}</div>` : ''}
    </div>
    <div class="prog"><p><b data-prog>0</b>/ ${S.cases.length} ${B('已學會', 'learned', true)}</p><div class="pips" data-pips aria-hidden="true">${S.cases.map(() => '<i></i>').join('')}</div></div>
  </div>
  <div class="toolbar">
    <label class="search">${ICON.search}<span class="vh">Search</span><input type="search" data-q placeholder="搜尋編號、名稱或公式 / Search by number, name or moves" autocomplete="off"></label>
    <div class="seg" data-learned role="group" aria-label="Learned filter"><button data-v="all" class="on">${B('全部', 'All', true)}</button><button data-v="todo">${B('未學', 'To learn', true)}</button><button data-v="done">${B('已學', 'Learned', true)}</button></div>
    <div class="groups" data-groups role="group" aria-label="Groups"></div>
    <span class="count" data-count></span>
  </div>
  <div class="cards" data-cards></div>`;
  const chips = [`<button class="on" data-g="all">${B('所有分組', 'All groups', true)}</button>`];
  if (setId === 'oll' || setId === 'pll') chips.push(`<button data-g="2look">2-look</button>`);
  for (const g of GROUPS[setId]) chips.push(`<button data-g="${g.id}">${B(g.zh, g.en, true)}</button>`);
  $('[data-groups]', p).innerHTML = chips.join('');
  $('[data-q]', p).addEventListener('input', (e) => { filters[setId].q = e.target.value; renderCards(setId); });
  $('[data-groups]', p).addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; filters[setId].group = b.dataset.g; $$('[data-g]', p).forEach((x) => x.classList.toggle('on', x === b)); renderCards(setId); });
  $('[data-learned]', p).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; filters[setId].learned = b.dataset.v; $$('[data-v]', p).forEach((x) => x.classList.toggle('on', x === b)); renderCards(setId); });
  $('[data-cards]', p).addEventListener('click', (e) => {
    const t = e.target.closest('.tick'); const card = e.target.closest('.card'); if (!card) return;
    if (t) { e.stopPropagation(); const id = card.dataset.id; const v = !isLearned(id); setLearned(id, v); card.classList.toggle('done', v); t.setAttribute('aria-pressed', v); refreshProgress(setId); if (filters[setId].learned !== 'all') renderCards(setId); return; }
    location.hash = `#/${setId}/${encodeURIComponent(card._case.key)}`;
  });
  $('[data-cards]', p).addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); e.target.click(); } });
  renderCards(setId);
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
  let html = '', shown = 0;
  for (const g of GROUPS[setId]) {
    const list = S.cases.filter((c) => c.group === g.id && matches(c, f)); if (!list.length) continue;
    html += `<div class="groupHead"><h2>${B(g.zh, g.en, true)}</h2><small>${list.length}</small></div>`;
    for (const c of list) {
      shown++;
      const on = isLearned(c.id);
      html += `<article class="card${on ? ' done' : ''}" data-id="${esc(c.id)}" tabindex="0" aria-label="${esc(c.label)}"><button class="tick" title="標記已學會 / Mark as learned" aria-label="Mark ${esc(c.label)} as learned" aria-pressed="${on}">${ICON.tick}</button><div class="thumb"><span class="wait">…</span><img alt=""></div><div class="cardTitle"><span>${esc(c.label)}</span>${c.twoLook ? '<span class="tag">2-look</span>' : ''}</div><code>${esc(c.alg)}</code></article>`;
    }
  }
  box.innerHTML = html || `<div class="empty">${B('沒有符合的情況。清除搜尋字，或改選「所有分組」與「全部」。', 'Nothing matches. Clear the search, or choose “All groups” and “All”.')}</div>`;
  $('[data-count]', p).textContent = `${shown} / ${S.cases.length}`;
  $$('.card', box).forEach((card) => { card._case = S.cases.find((c) => c.id === card.dataset.id); const hit = thumbCache.get(card._case.id); if (hit) { const img = card.querySelector('img'); img.src = hit; img.classList.add('ready'); card.querySelector('.wait').remove(); } else thumbObs.observe(card); });
}
function refreshProgress(setId) {
  const S = SETS[setId], p = $('#page-' + setId); if (!p || !$('[data-prog]', p)) return;
  const n = S.cases.filter((c) => isLearned(c.id)).length;
  $('[data-prog]', p).textContent = n;
  $$('[data-pips] i', p).forEach((pip, k) => pip.classList.toggle('on', k < n));
}

/* ------------------------------------------------------------------ MODAL PLAYER */
let pv = null; // modal CubeView
const P = { c: null, tokens: [], i: 0, playing: false, busy: false, speed: 1, loop: true, sess: 0 };
const dur = (t) => (t.turns === 2 || t.turns === -2 ? 560 : 400) / P.speed;
const modal = $('#modal');
function ensureView() { if (!pv) { pv = makeView($('#mCanvas'), { interactive: true, dist: 9.8 }); } return pv; }
function updateUI() {
  $$('.tok', $('#mInfo')).forEach((b, k) => { b.classList.toggle('done', k < P.i); b.classList.toggle('cur', k === P.i); });
  { const fin = $('#mFin'); if (fin) { const t = P.tokens[Math.min(P.i, P.tokens.length - 1)]; const key = t ? t.text : ''; if (fin.dataset.k !== key) { fin.dataset.k = key; const open = fin.querySelector('details')?.open; fin.innerHTML = fingerHTML(key, P.c.set); if (open) fin.querySelector('details').open = true; } } }
  $('#cPlay').innerHTML = P.playing ? ICON.pause : ICON.play;
  $('#cLoop').setAttribute('aria-pressed', P.loop);
}
async function waitIdle() { while (P.busy) await sleep(16); }
const invText = (s) => (s.endsWith("'") ? s.slice(0, -1) : s.endsWith('2') ? s : s + "'");
function gotoStep(i) { P.i = i; const c = caseBase(P.c).clone(); for (let k = 0; k < i; k++) c.applyMove(P.tokens[k].face, P.tokens[k].turns); pv.setCube(c); showBig($('#mBig'), i ? P.tokens[i - 1].text : ''); updateUI(); }
async function stepFwd() {
  if (P.busy || P.i >= P.tokens.length) return false;
  P.busy = true; const my = P.sess; const t = P.tokens[P.i];
  showBig($('#mBig'), t.text);
  await pv.move(t.face, t.turns, dur(t));
  if (my === P.sess) { P.i++; updateUI(); }
  P.busy = false; return true;
}
async function stepBack() {
  await waitIdle(); if (P.i <= 0) return; P.busy = true; const my = P.sess; const t = P.tokens[P.i - 1];
  showBig($('#mBig'), invText(t.text));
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
  const R = (x, y, w, h, letter, rx = 4) => { out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${col(letter)}" stroke="rgba(0,0,0,.45)" stroke-width="1" />`; };
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    R(off + (x + 1) * g, off + (z + 1) * g, cell, cell, f.get(`${x},1,${z}|0,1,0`));
    if (z === 1) R(off + (x + 1) * g, off + 3 * g - gap + gap + 0, cell, strip, f.get(`${x},1,1|0,0,1`), 3);
    if (z === -1) R(off + (x + 1) * g, off - gap - strip, cell, strip, f.get(`${x},1,-1|0,0,-1`), 3);
    if (x === 1) R(off + 3 * g - gap + gap, off + (z + 1) * g, strip, cell, f.get(`1,1,${z}|1,0,0`), 3);
    if (x === -1) R(off - gap - strip, off + (z + 1) * g, strip, cell, f.get(`-1,1,${z}|-1,0,0`), 3);
  }
  return out + '</svg>';
}

const learnLabel = (on) => (on ? ICON.tick + B('已學會', 'Learned', true) : B('標記為已學會', 'Mark as learned', true));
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
    <div class="meta"><span>${B(g.zh, g.en, true)}</span><span>${B(`${moveCount} 步`, `${moveCount} moves`, true)}</span>${c.twoLook ? '<span class="tag">2-look</span>' : ''}</div>
    <h2>${esc(c.label)}</h2>
    ${descLine}
    <div class="algbox" id="mAlg">${P.tokens.map((t, k) => `<button class="tok" data-k="${k}">${esc(t.text)}</button>`).join('')}</div>
    <div class="finger" id="mFin"></div>
    <div class="row2"><button class="btn" id="mCopy">${B('複製公式', 'Copy algorithm', true)}</button><button class="btn${isLearned(c.id) ? ' on' : ''}" id="mLearn" aria-pressed="${isLearned(c.id)}">${learnLabel(isLearned(c.id))}</button></div>
    ${c.set === 'oll' || c.set === 'pll' ? `<div class="infoRow"><div class="diagram" aria-hidden="true">${diagram(c)}</div><p class="small">${B('俯視圖：中間是頂面，四周細條是側面貼紙，下方是前面。', 'Top view: the centre is the top face, the strips are side stickers, and the bottom edge is the front.')}<br>${legendLine}</p></div>` : `<p class="small">${legendLine}</p>`}
    <div class="nav2"><button class="btn" id="mPrev" aria-label="Previous case: ${esc(prev.label)}">‹ ${esc(prev.label)}</button><button class="btn" id="mNext" aria-label="Next case: ${esc(next.label)}">${esc(next.label)} ›</button></div>`;
  $('[data-hint]', modal).innerHTML = B('拖曳旋轉，雙擊重設角度', 'Drag to rotate, double-click to reset', true);
  $('#mBig').textContent = '';
  $('#mAlg').onclick = (e) => { const b = e.target.closest('.tok'); if (!b) return; pause(); waitIdle().then(() => gotoStep(+b.dataset.k + 1)); };
  $('#mCopy').onclick = async (e) => { try { await navigator.clipboard.writeText(c.alg); e.currentTarget.innerHTML = B('已複製', 'Copied', true); setTimeout(() => { $('#mCopy').innerHTML = B('複製公式', 'Copy algorithm', true); }, 1400); } catch { e.currentTarget.innerHTML = B('無法存取剪貼簿，請手動選取', 'Clipboard blocked: select the moves by hand', true); } };
  $('#mLearn').onclick = () => { const val = !isLearned(c.id); setLearned(c.id, val); $('#mLearn').classList.toggle('on', val); $('#mLearn').setAttribute('aria-pressed', val); $('#mLearn').innerHTML = learnLabel(val); const card = $(`.card[data-id="${CSS.escape(c.id)}"]`); if (card) { card.classList.toggle('done', val); card.querySelector('.tick').setAttribute('aria-pressed', val); } refreshProgress(c.set); };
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

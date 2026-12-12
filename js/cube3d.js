// three.js renderer for the cube model in cube-core.js
import * as THREE from '../vendor/three.min.js';
import { Cube, FACE_COLOR, NORMALS, moveInfo } from './cube-core.js';

export const GRAY = '#8b929c';
const AXIS = ['x', 'y', 'z'];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function roundedRect(w, r) {
  const s = new THREE.Shape(), h = w / 2;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}
const STICKER_GEO = new THREE.ShapeGeometry(roundedRect(0.86, 0.14), 6);
const BODY_GEO = new THREE.BoxGeometry(0.97, 0.97, 0.97);
const BODY_MAT = new THREE.MeshLambertMaterial({ color: '#0d0e10' });
const matCache = new Map();
const matFor = (hex) => { let m = matCache.get(hex); if (!m) { m = new THREE.MeshLambertMaterial({ color: hex }); matCache.set(hex, m); } return m; };

const rotQuat = (rot) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
  rot[0], rot[1], rot[2], 0, rot[3], rot[4], rot[5], 0, rot[6], rot[7], rot[8], 0, 0, 0, 0, 1));

export class CubeView {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve });
    this.renderer.setPixelRatio(opts.pixelRatio || Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-3, 6, 8); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 0.7); rim.position.set(6, -2, -4); this.scene.add(rim);
    this.view = new THREE.Group(); this.view.rotation.order = 'YXZ'; this.scene.add(this.view);
    this.cubeGroup = new THREE.Group(); this.view.add(this.cubeGroup);
    this.pivot = new THREE.Group(); this.view.add(this.pivot);
    this.yaw = -0.62; this.pitch = 0.5; this.applyView();
    this.meshes = new Map(); // cubie id -> Group
    this.stickers = [];
    this._build();
    this.anim = null; this._raf = 0; this.dragging = false; this.autoSpin = !!opts.autoSpin; this._last = 0;
    this.cube = new Cube();
    this.syncFromModel();
    this.colorMode = null;
    if (opts.interactive) this._bindPointer();
    this.resize();
    if (opts.observe !== false && typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement || canvas);
    }
  }
  _build() {
    for (const q of new Cube().cubies) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(BODY_GEO, BODY_MAT));
      for (const s of q.stickers) {
        const m = new THREE.Mesh(STICKER_GEO, matFor(FACE_COLOR[s.c]));
        const n = new THREE.Vector3(...s.n);
        m.position.copy(n).multiplyScalar(0.4865);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        m.userData = { c: s.c, home: q.home, id: q.id };
        g.add(m); this.stickers.push(m);
      }
      this.meshes.set(q.id, g); this.cubeGroup.add(g);
    }
  }
  // fn(home, stickerLetter) -> hex colour (or null for the normal colour)
  setColorMode(fn) {
    this.colorMode = fn;
    for (const m of this.stickers) { const hex = (fn && fn(m.userData.home, m.userData.c)) || FACE_COLOR[m.userData.c]; m.material = matFor(hex); }
    this.requestRender();
  }
  syncFromModel() {
    for (const q of this.cube.cubies) { const g = this.meshes.get(q.id); g.position.set(q.pos[0], q.pos[1], q.pos[2]); g.quaternion.copy(rotQuat(q.rot)); }
  }
  setCube(cube) { this.cancelAnim(); this.cube = cube; this.syncFromModel(); this.requestRender(); }
  applyView() { this.view.rotation.set(this.pitch, this.yaw, 0); }
  setView(yawDeg, pitchDeg) { this.yaw = yawDeg * Math.PI / 180; this.pitch = pitchDeg * Math.PI / 180; this.applyView(); this.requestRender(); }
  resize(w, h) {
    const p = this.canvas.parentElement;
    w = w || (p ? p.clientWidth : 300); h = h || (p ? p.clientHeight : 300);
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    const dist = Math.max(this.opts.dist || 11.5, 10.4 / Math.max(0.45, w / h));
    this.camera.position.set(0, 0, dist); this.camera.updateProjectionMatrix();
    this.requestRender();
  }
  render() { this.renderer.render(this.scene, this.camera); }
  requestRender() { if (!this._raf) this._raf = requestAnimationFrame((t) => this._frame(t)); }
  _frame(now) {
    this._raf = 0;
    const dt = this._last ? Math.min(0.05, (now - this._last) / 1000) : 0; this._last = now;
    let keep = false;
    if (this.autoSpin && !this.dragging && !this.anim) { this.yaw += dt * 0.25; this.applyView(); keep = true; }
    if (this.anim) {
      const a = this.anim; const t = Math.min(1, (now - a.t0) / a.ms);
      this.pivot.rotation[AXIS[a.axis]] = a.angle * ease(t);
      if (t >= 1) this._finishAnim(); else keep = true;
    }
    this.render();
    if (keep || this.dragging) this.requestRender(); else this._last = 0;
  }
  cancelAnim() {
    if (!this.anim) return;
    const a = this.anim; this.anim = null;
    for (const g of [...this.pivot.children]) this.cubeGroup.add(g);
    this.pivot.rotation.set(0, 0, 0);
    this.cube.applyMove(a.face, a.turns); this.syncFromModel();
    a.resolve();
  }
  _finishAnim() {
    const a = this.anim; this.anim = null;
    for (const g of [...this.pivot.children]) this.cubeGroup.add(g);
    this.pivot.rotation.set(0, 0, 0);
    this.cube.applyMove(a.face, a.turns); this.syncFromModel();
    a.resolve();
  }
  // Turn a layer of the *current model*; resolves when finished. ms<=0 is instant.
  move(face, turns, ms) {
    this.cancelAnim();
    if (!ms || ms <= 0) { this.cube.applyMove(face, turns); this.syncFromModel(); this.requestRender(); return Promise.resolve(); }
    const info = moveInfo(face, turns);
    return new Promise((resolve) => {
      for (const q of this.cube.layerCubies(info.axis, info.layers)) this.pivot.add(this.meshes.get(q.id));
      this.anim = { face, turns, axis: info.axis, angle: info.angle, ms, t0: performance.now(), resolve };
      this.pivot.rotation.set(0, 0, 0);
      this.requestRender();
    });
  }
  snapshot(w, h) {
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.position.set(0, 0, this.opts.dist || 11.5); this.camera.updateProjectionMatrix();
    this.render(); return this.canvas.toDataURL('image/png');
  }
  _bindPointer() {
    const c = this.canvas; let lx = 0, ly = 0, id = null;
    c.style.touchAction = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'pan-y' : 'none'; // touch: vertical swipes scroll the page, sideways swipes turn the cube c.style.cursor = 'grab';
    c.addEventListener('pointerdown', (e) => { id = e.pointerId; c.setPointerCapture(id); this.dragging = true; lx = e.clientX; ly = e.clientY; c.style.cursor = 'grabbing'; this.requestRender(); });
    c.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerId !== id) return;
      this.yaw += (e.clientX - lx) * 0.011; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + (e.clientY - ly) * 0.011));
      lx = e.clientX; ly = e.clientY; this.applyView(); this.requestRender();
    });
    const end = (e) => { if (e.pointerId !== id) return; this.dragging = false; c.style.cursor = 'grab'; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', () => this.setView(-35, 29));
  }
  dispose() { this.ro && this.ro.disconnect(); cancelAnimationFrame(this._raf); this.renderer.dispose(); }
}

// ---- colour modes (applied per sticker; follows the piece, not the position)
export const MODES = {
  full: null,
  // F2L: last-layer pieces grey, everything else (cross, pairs) coloured
  f2l: (home, c) => (home[1] === 1 ? GRAY : null),
  // OLL: lower two layers coloured, last layer shows only yellow stickers
  oll: (home, c) => (home[1] === 1 && c !== 'U' ? GRAY : null),
  pll: null,
  // Cross: only bottom edges + centres coloured
  cross: (home, c) => {
    const nz = (home[0] ? 1 : 0) + (home[1] ? 1 : 0) + (home[2] ? 1 : 0);
    if (nz === 1) return null;
    if (nz === 2 && home[1] === -1) return null;
    return GRAY;
  },
};

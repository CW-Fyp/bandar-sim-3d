// Model 3D prosedural: bangunan, jalan, pokok, kereta, prop. Satu petak = 1 unit.
// Setiap geometri bangunan ada 3 kumpulan bahan: 0 biasa, 1 tingkap kediaman, 2 kaca pejabat.
import * as THREE from 'three';
import { rng } from './world.js';

const _v = new THREE.Vector3(), _c = new THREE.Color();

export class GB { // pembina geometri
  constructor() { this.g = [0, 1, 2].map(() => ({ p: [], n: [], c: [], u: [] })); }
  quad(a, b, c, d, col, grp = 0, uv = null, out = null) {
    const G = this.g[grp]; const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), Cv = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
    const n = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(Cv, A)).normalize();
    let vs = [A, Bv, Cv, D], us = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    if (out && n.dot(out) < 0) { vs = [A, D, Cv, Bv]; us = [us[0], us[3], us[2], us[1]]; n.negate(); }
    _c.set(col);
    for (const k of [0, 1, 2, 0, 2, 3]) { const v = vs[k]; G.p.push(v.x, v.y, v.z); G.n.push(n.x, n.y, n.z); G.c.push(_c.r, _c.g, _c.b); G.u.push(us[k][0], us[k][1]); }
  }
  // kotak: tengah (x,z), tapak y, lebar w (x), tinggi h, dalam d (z). win: 0 tiada, 1 kediaman, 2 kaca. cw/ch = saiz sel tingkap
  box(x, y, z, w, h, d, col, win = 0, cw = 0.12, ch = 0.12, top = null) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const su = (len) => len / (cw * 4), sv = h / (ch * 4), v0 = (y % (ch * 4)) / (ch * 4) * 0;
    const side = (a, b, c, d2, len, o) => this.quad(a, b, c, d2, col, win, win ? [[0, v0], [su(len), v0], [su(len), v0 + sv], [0, v0 + sv]] : null, o);
    side([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], w, new THREE.Vector3(0, 0, 1));
    side([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], w, new THREE.Vector3(0, 0, -1));
    side([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], d, new THREE.Vector3(1, 0, 0));
    side([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], d, new THREE.Vector3(-1, 0, 0));
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], top || col, 0, null, new THREE.Vector3(0, 1, 0));
    if (y > 0.01) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], col, 0, null, new THREE.Vector3(0, -1, 0));
    return this;
  }
  // bumbung pelana sepanjang paksi x (axis 'x') atau z
  gable(x, y, z, w, d, rh, col, axis = 'x', gableCol = null) {
    const o = 0.04, x0 = x - w / 2 - o, x1 = x + w / 2 + o, z0 = z - d / 2 - o, z1 = z + d / 2 + o, yt = y + rh;
    if (axis === 'x') {
      this.quad([x0, y, z1], [x1, y, z1], [x1, yt, z], [x0, yt, z], col, 0, null, new THREE.Vector3(0, 1, 1));
      this.quad([x1, y, z0], [x0, y, z0], [x0, yt, z], [x1, yt, z], col, 0, null, new THREE.Vector3(0, 1, -1));
      const gc = gableCol || col; const xa = x - w / 2, xb = x + w / 2;
      this.tri([xa, y, z0 + o], [xa, y, z1 - o], [xa, yt, z], gc, new THREE.Vector3(-1, 0, 0));
      this.tri([xb, y, z1 - o], [xb, y, z0 + o], [xb, yt, z], gc, new THREE.Vector3(1, 0, 0));
    } else {
      this.quad([x1, y, z0], [x1, y, z1], [x, yt, z1], [x, yt, z0], col, 0, null, new THREE.Vector3(1, 1, 0));
      this.quad([x0, y, z1], [x0, y, z0], [x, yt, z0], [x, yt, z1], col, 0, null, new THREE.Vector3(-1, 1, 0));
      const gc = gableCol || col; const za = z - d / 2, zb = z + d / 2;
      this.tri([x0 + o, y, za], [x1 - o, y, za], [x, yt, za], gc, new THREE.Vector3(0, 0, -1));
      this.tri([x1 - o, y, zb], [x0 + o, y, zb], [x, yt, zb], gc, new THREE.Vector3(0, 0, 1));
    }
    return this;
  }
  tri(a, b, c, col, out) {
    const G = this.g[0]; const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), C = new THREE.Vector3(...c);
    const n = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    let vs = [A, Bv, C]; if (out && n.dot(out) < 0) { vs = [A, C, Bv]; n.negate(); }
    _c.set(col); for (const v of vs) { G.p.push(v.x, v.y, v.z); G.n.push(n.x, n.y, n.z); G.c.push(_c.r, _c.g, _c.b); G.u.push(0, 0); }
  }
  // gabung geometri three biasa (silinder, kon, sfera) dengan warna & kedudukan
  add(geo, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, grp = 0, rx = 0, rz = 0, uvs = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m); const G = this.g[grp], P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
    _c.set(col);
    for (let i = 0; i < P.count; i++) { G.p.push(P.getX(i), P.getY(i), P.getZ(i)); G.n.push(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); G.c.push(_c.r, _c.g, _c.b); G.u.push(U ? U.getX(i) * (uvs ? uvs[0] : 2) : 0, U ? U.getY(i) * (uvs ? uvs[1] : sy * 6) : 0); }
    g.dispose(); return this;
  }
  cyl(x, y, z, r, h, col, seg = 10, grp = 0, r2 = null) { return this.add(new THREE.CylinderGeometry(r2 ?? r, r, h, seg, 1), col, x, y + h / 2, z, 1, 1, 1, 0, grp, 0, 0, [Math.max(1, Math.round(Math.PI * 2 * r / (grp === 1 ? 0.48 : 0.5))), h / (grp === 1 ? 0.6 : 0.56)]); }
  build() {
    const g = new THREE.BufferGeometry(); const P = [], Nn = [], C = [], U = []; let off = 0;
    this.g.forEach((G, i) => { const cnt = G.p.length / 3; if (cnt) { g.addGroup(off, cnt, i); off += cnt; } P.push(...G.p); Nn.push(...G.n); C.push(...G.c); U.push(...G.u); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.computeBoundingSphere(); return g;
  }
}

// ---------- Tekstur tingkap (dilukis pada kanvas) ----------
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function makeMaterials() {
  const r = rng(5);
  const lit = Array.from({ length: 16 }, () => r() < 0.34 ? ['#ffd38a', '#ffe7b0', '#fff4d6', '#cfe6ff'][(r() * 4) | 0] : null);
  const res = canvasTex(128, 128, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); const s = w / 4;
    for (let i = 0; i < 16; i++) { const cx = (i % 4) * s, cy = ((i / 4) | 0) * s; x.fillStyle = '#d9d9d9'; x.fillRect(cx + s * 0.2, cy + s * 0.2, s * 0.6, s * 0.62);
      x.fillStyle = '#3b4f63'; x.fillRect(cx + s * 0.26, cy + s * 0.25, s * 0.48, s * 0.52); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(cx + s * 0.26, cy + s * 0.25, s * 0.48, s * 0.12); x.fillStyle = '#bbb'; x.fillRect(cx, cy + s * 0.94, s, s * 0.06); } });
  const resE = canvasTex(128, 128, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); const s = w / 4;
    for (let i = 0; i < 16; i++) if (lit[i]) { x.fillStyle = lit[i]; x.fillRect((i % 4) * s + s * 0.26, ((i / 4) | 0) * s + s * 0.25, s * 0.48, s * 0.52); } });
  const lit2 = Array.from({ length: 16 }, () => r() < 0.5);
  const off = canvasTex(128, 128, (x, w) => { const s = w / 4; x.fillStyle = '#e9eef3'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 16; i++) { const cx = (i % 4) * s, cy = ((i / 4) | 0) * s; const g = x.createLinearGradient(cx, cy, cx + s, cy + s); g.addColorStop(0, '#d4e6f4'); g.addColorStop(0.5, '#9fc0da'); g.addColorStop(1, '#6f93b0');
      x.fillStyle = g; x.fillRect(cx + s * 0.06, cy + s * 0.08, s * 0.88, s * 0.8); } });
  const offE = canvasTex(128, 128, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); const s = w / 4;
    for (let i = 0; i < 16; i++) if (lit2[i]) { x.fillStyle = i % 3 ? '#dfeeff' : '#ffe2a8'; x.fillRect((i % 4) * s + s * 0.06, ((i / 4) | 0) * s + s * 0.08, s * 0.88, s * 0.8); } });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
  const winR = new THREE.MeshStandardMaterial({ vertexColors: true, map: res, emissiveMap: resE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, roughness: 0.7 });
  const winO = new THREE.MeshStandardMaterial({ vertexColors: true, map: off, emissiveMap: offE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, roughness: 0.18, metalness: 0.35, envMapIntensity: 1.2 });
  return { plain, winR, winO, arr: [plain, winR, winO] };
}

// ---------- Palet ----------
const WALL = ['#f4efe6', '#e9dccb', '#f2e3c6', '#dfe8ea', '#f6d7c3', '#e8eddc', '#d9d4cc', '#fbf3e3'];
const ROOF = ['#b5523b', '#9a4433', '#566a7a', '#7b5b45', '#c26b3f', '#3f5868'];
const pick = (r, a) => a[(r() * a.length) | 0];

// ---------- Bangunan zon. type 1 R, 2 C, 3 I ; lvl 1..3 ; v = varian ----------
export const ZVARS = { 1: [0, 4, 3, 3, 2, 2, 1], 2: [0, 3, 3, 3], 3: [0, 3, 3, 2, 2] };
export function zoneGeo(type, lvl, v) {
  const r = rng(type * 1000 + lvl * 100 + v * 7 + 3), g = new GB();
  const wall = pick(r, WALL), roof = pick(r, ROOF);
  g.box(0, 0, 0, 0.94, 0.03, 0.94, '#b9b3a6'); // tapak
  if (type === 1) {
    if (lvl === 1) {
      if (v === 0) { // banglo kecil + taman
        g.box(-0.08, 0.03, -0.05, 0.5, 0.3, 0.42, wall, 1, 0.1, 0.1).gable(-0.08, 0.33, -0.05, 0.5, 0.42, 0.2, roof, 'x', wall);
        g.box(0.18, 0.03, 0.18, 0.2, 0.22, 0.24, wall, 1, 0.1, 0.1).gable(0.18, 0.25, 0.18, 0.2, 0.24, 0.12, roof, 'z');
        g.box(0, 0.031, 0.36, 0.94, 0.005, 0.2, '#6aa84f'); g.add(new THREE.IcosahedronGeometry(0.1, 0), '#3e8a3a', -0.33, 0.22, 0.3);
        g.cyl(-0.33, 0.03, 0.3, 0.02, 0.12, '#6b4a2b', 5);
      } else if (v === 1) { // rumah kampung bertiang
        for (const [a, b] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2], [0, -0.2], [0, 0.2]]) g.box(a, 0.03, b, 0.05, 0.2, 0.05, '#5b3f28');
        g.box(0, 0.23, 0, 0.6, 0.24, 0.46, '#a5714a', 1, 0.11, 0.11).gable(0, 0.47, 0, 0.6, 0.46, 0.3, '#7a3b2c', 'x', '#8d5a38');
        g.box(0, 0.03, 0.31, 0.24, 0.2, 0.06, '#5b3f28'); g.box(0, 0.23, 0.3, 0.3, 0.02, 0.14, '#8d5a38');
      } else if (v === 2) { // rumah teres 3 unit
        for (let k = -1; k <= 1; k++) { const wc = WALL[(k + 4 + v) % WALL.length]; g.box(k * 0.28, 0.03, -0.04, 0.27, 0.42, 0.56, wc, 1, 0.09, 0.105); }
        g.gable(0, 0.45, -0.04, 0.84, 0.56, 0.18, roof, 'x', wall); g.box(0, 0.031, 0.34, 0.9, 0.01, 0.2, '#888276');
      } else { // banglo moden bumbung rata
        g.box(-0.05, 0.03, -0.06, 0.6, 0.26, 0.5, '#f3f3f0', 2, 0.12, 0.13).box(0.08, 0.29, -0.1, 0.42, 0.22, 0.38, '#3d3f44', 2, 0.12, 0.11);
        g.box(0.26, 0.031, 0.3, 0.3, 0.01, 0.24, '#5fc3e4'); g.box(-0.3, 0.031, 0.3, 0.3, 0.006, 0.24, '#6aa84f');
      }
    } else if (lvl === 2) {
      const fl = 4 + v, h = fl * 0.16;
      if (v === 0) { g.box(0, 0.03, 0, 0.78, h, 0.6, wall, 1, 0.13, 0.16); for (let f = 1; f < fl; f++) g.box(0, 0.03 + f * 0.16, 0.32, 0.7, 0.025, 0.08, '#cfcfcf'); g.box(0.2, 0.03 + h, -0.1, 0.16, 0.12, 0.16, '#8aa0b0'); }
      else if (v === 1) { g.box(-0.18, 0.03, 0, 0.44, h, 0.78, wall, 1, 0.13, 0.16).box(0.2, 0.03, 0.18, 0.38, h * 0.8, 0.42, pick(r, WALL), 1, 0.13, 0.16); g.gable(-0.18, 0.03 + h, 0, 0.44, 0.78, 0.18, roof, 'z'); }
      else { g.box(0, 0.03, 0, 0.82, 0.18, 0.82, '#9aa3a8', 2, 0.2, 0.18).box(0, 0.21, 0, 0.66, h, 0.62, wall, 1, 0.13, 0.16); g.box(0, 0.21 + h, 0, 0.7, 0.04, 0.66, '#7b8288'); }
    } else {
      const fl = 14 + v * 5, h = fl * 0.15;
      if (v === 0) { g.box(0, 0.03, 0, 0.86, 0.2, 0.86, '#a8b0b5', 2, 0.2, 0.2).box(0, 0.23, 0, 0.6, h, 0.6, wall, 1, 0.12, 0.15); g.box(0, 0.23 + h, 0, 0.64, 0.06, 0.64, '#6f7a80').cyl(0, 0.29 + h, 0, 0.12, 0.12, '#c44', 8); }
      else if (v === 1) { g.box(-0.14, 0.03, 0, 0.5, h, 0.7, wall, 1, 0.12, 0.15).box(0.2, 0.03, 0, 0.4, h * 0.72, 0.6, pick(r, WALL), 1, 0.12, 0.15); g.box(-0.14, 0.03 + h, 0, 0.36, 0.25, 0.5, '#d8dde0', 2); }
      else { g.cyl(0, 0.03, 0, 0.34, h, wall, 12, 1); g.cyl(0, 0.03 + h, 0, 0.36, 0.08, '#7b8288', 12); g.cyl(0, 0.11 + h, 0, 0.02, 0.4, '#ccc', 4); }
    }
  } else if (type === 2) {
    if (lvl === 1) {
      if (v === 0) { // kedai dua tingkat berwarna
        const cols = ['#e6a57e', '#8ec3b0', '#f0d48a']; for (let k = -1; k <= 1; k++) { g.box(k * 0.28, 0.03, -0.05, 0.27, 0.5, 0.5, cols[k + 1], 1, 0.09, 0.12); g.box(k * 0.28, 0.2, 0.23, 0.27, 0.03, 0.12, ['#c0392b', '#2e86c1', '#27ae60'][k + 1]); }
        g.box(0, 0.53, -0.05, 0.86, 0.05, 0.52, '#cfc6b5');
      } else if (v === 1) { g.box(0, 0.03, -0.05, 0.8, 0.28, 0.6, '#f1ece2', 2, 0.18, 0.14); g.box(0, 0.24, 0.28, 0.84, 0.03, 0.14, '#e67e22'); g.box(0, 0.32, 0.22, 0.5, 0.1, 0.03, '#f8f8f8'); g.box(0, 0.031, 0.37, 0.9, 0.005, 0.14, '#9a948a'); }
      else { g.box(0.05, 0.03, 0, 0.5, 0.22, 0.5, '#fafafa', 2, 0.18, 0.12); g.box(0.05, 0.25, 0, 0.56, 0.03, 0.56, '#c0392b'); g.cyl(-0.32, 0.03, 0.3, 0.02, 0.4, '#555', 5); g.box(-0.32, 0.43, 0.3, 0.16, 0.1, 0.03, '#f1c40f'); g.box(-0.2, 0.031, 0, 0.3, 0.005, 0.8, '#7f7a72'); }
    } else if (lvl === 2) {
      const h = 0.9 + v * 0.3;
      if (v === 0) { g.box(0, 0.03, 0, 0.8, h, 0.7, '#dfe6ea', 2, 0.14, 0.16); g.box(0, 0.03 + h, 0, 0.6, 0.12, 0.5, '#9aa5ad'); }
      else if (v === 1) { g.box(0, 0.03, 0, 0.9, 0.35, 0.86, '#ece3d3', 2, 0.25, 0.17); g.box(0, 0.38, 0.1, 0.6, h * 0.8, 0.5, '#bcd2df', 2, 0.14, 0.16); g.box(0, 0.25, 0.44, 0.5, 0.08, 0.02, '#e74c3c'); }
      else { g.box(-0.15, 0.03, 0, 0.5, h, 0.7, '#9db8cc', 2, 0.12, 0.15).box(0.25, 0.03, 0.1, 0.36, h * 0.6, 0.5, '#e8e8e8', 2, 0.12, 0.15); }
    } else {
      const h = 2.6 + v * 0.9;
      if (v === 0) { g.box(0, 0.03, 0, 0.72, h, 0.72, '#a9c6de', 2, 0.12, 0.15).box(0, 0.03 + h, 0, 0.52, h * 0.25, 0.52, '#a9c6de', 2, 0.12, 0.15); g.cyl(0, 0.03 + h * 1.25, 0, 0.015, 0.6, '#ddd', 4); }
      else if (v === 1) { g.cyl(0, 0.03, 0, 0.4, h * 0.6, '#9ab9cf', 14, 2); g.cyl(0, 0.03 + h * 0.6, 0, 0.32, h * 0.35, '#9ab9cf', 14, 2); g.add(new THREE.ConeGeometry(0.32, 0.5, 14), '#b9c6d0', 0, 0.03 + h * 0.95 + 0.25, 0); }
      else { g.box(0, 0.03, 0, 0.9, 0.3, 0.9, '#d6d0c4', 2, 0.25, 0.15); g.box(-0.12, 0.33, -0.1, 0.5, h, 0.5, '#6f8fa8', 2, 0.12, 0.14).box(0.22, 0.33, 0.2, 0.36, h * 0.7, 0.36, '#9bb5c9', 2, 0.12, 0.14); g.add(new THREE.ConeGeometry(0.06, 0.6, 6), '#e0e0e0', -0.12, 0.63 + h, -0.1); }
    }
  } else {
    if (lvl === 1) {
      if (v === 0) { g.box(0, 0.03, -0.05, 0.8, 0.3, 0.62, '#b8b0a2').gable(0, 0.33, -0.05, 0.8, 0.62, 0.12, '#7f8c8d', 'x'); g.box(0, 0.03, 0.27, 0.3, 0.2, 0.01, '#5d6d7e'); g.box(0, 0.031, 0.38, 0.9, 0.005, 0.16, '#77736b'); }
      else if (v === 1) { g.box(-0.1, 0.03, 0, 0.6, 0.32, 0.6, '#c9b79c'); g.cyl(0.3, 0.03, -0.25, 0.06, 0.8, '#8e6e53', 8); g.cyl(0.3, 0.83, -0.25, 0.065, 0.04, '#c0392b', 8); g.cyl(0.3, 0.03, 0.2, 0.12, 0.3, '#95a5a6', 10); }
      else { for (let k = -1; k <= 1; k++) g.box(k * 0.28, 0.03, 0, 0.26, 0.26, 0.7, '#a7b1b7').gable(k * 0.28, 0.29, 0, 0.26, 0.7, 0.1, '#5d7380', 'z'); }
    } else if (lvl === 2) {
      if (v === 0) { g.box(0, 0.03, 0, 0.86, 0.45, 0.7, '#9fa7ad'); for (let k = 0; k < 3; k++) g.gable(-0.29 + k * 0.29, 0.48, 0, 0.27, 0.7, 0.14, '#6c7a86', 'z'); g.cyl(0.32, 0.03, 0.3, 0.07, 1.4, '#7b5e4b', 8); g.cyl(0.32, 1.43, 0.3, 0.075, 0.06, '#e8e8e8', 8); }
      else if (v === 1) { g.box(-0.2, 0.03, 0, 0.44, 0.5, 0.8, '#c4b59a'); for (const z of [-0.25, 0.05, 0.32]) { g.cyl(0.22, 0.03, z, 0.13, 0.55, '#d0d3d4', 12); g.add(new THREE.SphereGeometry(0.13, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#d0d3d4', 0.22, 0.58, z); } }
      else { g.box(0, 0.03, -0.1, 0.8, 0.6, 0.5, '#8b9ba6', 2, 0.2, 0.2); g.cyl(-0.25, 0.03, 0.3, 0.06, 1.2, '#666', 8); g.cyl(0, 0.03, 0.3, 0.06, 1.0, '#666', 8); g.box(0.25, 0.03, 0.3, 0.2, 0.3, 0.2, '#d35400'); }
    } else {
      if (v === 0) { g.box(0, 0.03, 0, 0.88, 0.7, 0.88, '#e3e7ea', 2, 0.22, 0.18); g.box(0, 0.73, 0, 0.5, 0.25, 0.5, '#b0bec5'); for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3]]) g.box(a, 0.73, b, 0.14, 0.12, 0.14, '#78909c'); }
      else { g.cyl(-0.18, 0.03, -0.1, 0.3, 1.2, '#cfd8dc', 16, 0, 0.2); g.box(0.28, 0.03, 0.15, 0.3, 0.8, 0.6, '#90a4ae', 2, 0.2, 0.2); g.cyl(0.28, 0.83, 0.3, 0.05, 0.9, '#777', 8); }
    }
  }
  return g.build();
}
// Ketinggian kira-kira untuk ikon atas bangunan
export function zoneHeight(type, lvl, v) { if (lvl > 3) return type === 3 ? 2.4 : 3.2 + (lvl - 3) * 0.9; if (lvl <= 1) return 0.6; if (lvl === 2) return type === 3 ? 0.9 : 1.1 + v * 0.2; return type === 1 ? 2.5 + v * 0.7 : type === 2 ? 3 + v : 1.4; }

// ---------- Bangunan khas ----------
export function specialGeo(key) {
  const g = new GB(), s = { 2: 1, 1: 0.5 };
  switch (key) {
    case 'coal': g.box(0, 0, 0, 1.9, 0.04, 1.9, '#8d8a80'); g.box(-0.35, 0.04, -0.2, 1, 0.7, 1.1, '#9c8f80', 2, 0.3, 0.2); g.box(-0.35, 0.74, -0.2, 1.04, 0.06, 1.14, '#6d6359');
      g.cyl(0.5, 0.04, -0.55, 0.16, 2.4, '#b6aa9c', 12, 0, 0.11); g.cyl(0.5, 2.3, -0.55, 0.12, 0.14, '#c0392b', 12); g.cyl(0.5, 0.04, 0.0, 0.16, 2.0, '#b6aa9c', 12, 0, 0.11); g.cyl(0.5, 1.9, 0.0, 0.12, 0.14, '#c0392b', 12);
      g.add(new THREE.ConeGeometry(0.4, 0.3, 8), '#222', 0.35, 0.18, 0.6, 1, 1, 1.3); g.box(-0.6, 0.04, 0.65, 0.5, 0.25, 0.3, '#7f8c8d'); break;
    case 'solar': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#7a8b5a'); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.add(new THREE.BoxGeometry(0.36, 0.02, 0.5), '#1f3a5f', -0.66 + i * 0.44, 0.2, -0.6 + j * 0.6, 1, 1, 1, 0, 2, -0.45); g.box(-0.66 + i * 0.44, 0.03, -0.6 + j * 0.6, 0.03, 0.16, 0.03, '#888'); } g.box(0.75, 0.03, 0.8, 0.3, 0.2, 0.2, '#ddd'); break;
    case 'wind': g.box(0, 0, 0, 0.5, 0.04, 0.5, '#9a9a90'); g.cyl(0, 0.04, 0, 0.06, 2.4, '#f2f2f2', 10, 0, 0.035); g.box(0, 2.4, 0.05, 0.12, 0.12, 0.26, '#eee'); break;
    case 'pump': g.box(0, 0, 0, 0.9, 0.03, 0.9, '#9a9a90'); g.box(-0.1, 0.03, -0.1, 0.55, 0.4, 0.5, '#5dade2', 2, 0.2, 0.2); g.box(-0.1, 0.43, -0.1, 0.6, 0.04, 0.56, '#2e4053');
      g.add(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), '#7f8c8d', 0.25, 0.12, 0.25, 1, 1, 1, 0, 0, Math.PI / 2, Math.PI / 4); g.cyl(0.28, 0.03, -0.25, 0.12, 0.35, '#aab7b8', 10); break;
    case 'tower': g.box(0, 0, 0, 0.8, 0.03, 0.8, '#9a9a90'); for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(new THREE.CylinderGeometry(0.025, 0.035, 1.2, 5), '#7f8c8d', a * 0.8, 0.63, b * 0.8, 1, 1, 1, 0, 0, b * 0.2, -a * 0.2);
      g.add(new THREE.SphereGeometry(0.33, 14, 10), '#5dade2', 0, 1.42, 0, 1, 0.85, 1); g.cyl(0, 1.16, 0, 0.1, 0.12, '#7f8c8d'); break;
    case 'police': g.box(0, 0, 0, 0.94, 0.03, 0.94, '#b9b3a6'); g.box(0, 0.03, -0.08, 0.8, 0.5, 0.6, '#eef1f4', 2, 0.14, 0.16); g.box(0, 0.53, -0.08, 0.84, 0.06, 0.64, '#1f4e8c'); g.box(0, 0.34, 0.23, 0.5, 0.08, 0.02, '#1f4e8c');
      g.cyl(0.35, 0.03, 0.32, 0.015, 0.7, '#ccc', 4); g.box(0.42, 0.62, 0.32, 0.14, 0.08, 0.01, '#1f4e8c'); g.box(-0.2, 0.031, 0.35, 0.4, 0.005, 0.18, '#666'); break;
    case 'fire': g.box(0, 0, 0, 0.94, 0.03, 0.94, '#b9b3a6'); g.box(-0.08, 0.03, -0.05, 0.7, 0.48, 0.7, '#c0392b', 1, 0.12, 0.16); for (let k = -1; k <= 1; k++) g.box(-0.08 + k * 0.22, 0.03, 0.31, 0.17, 0.25, 0.01, '#ecf0f1');
      g.box(0.35, 0.03, -0.25, 0.2, 1.0, 0.2, '#a93226', 1, 0.1, 0.12); g.box(0.35, 1.03, -0.25, 0.24, 0.06, 0.24, '#555'); break;
    case 'clinic': g.box(0, 0, 0, 0.94, 0.03, 0.94, '#b9b3a6'); g.box(0, 0.03, -0.05, 0.78, 0.42, 0.62, '#fbfcfc', 2, 0.14, 0.15); g.box(0, 0.45, -0.05, 0.82, 0.05, 0.66, '#16a085');
      g.box(0, 0.31, 0.27, 0.16, 0.05, 0.01, '#e74c3c'); g.box(0, 0.31, 0.27, 0.05, 0.16, 0.012, '#e74c3c'); break;
    case 'hosp': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#b9b3a6'); g.box(0, 0.03, -0.2, 1.6, 0.4, 1.2, '#f5f7f8', 2, 0.16, 0.16); g.box(-0.45, 0.43, -0.2, 0.5, 1.2, 1.0, '#f5f7f8', 1, 0.12, 0.15).box(0.45, 0.43, -0.2, 0.5, 1.2, 1.0, '#f5f7f8', 1, 0.12, 0.15).box(0, 0.43, -0.2, 0.5, 0.9, 0.5, '#d6eaf8', 2, 0.12, 0.15);
      g.cyl(0.45, 1.63, -0.2, 0.22, 0.03, '#2c3e50', 14); g.box(0.45, 1.665, -0.2, 0.06, 0.005, 0.24, '#f1c40f').box(0.45, 1.665, -0.2, 0.2, 0.005, 0.05, '#f1c40f'); g.box(-0.45, 1.2, 0.31, 0.2, 0.06, 0.01, '#e74c3c').box(-0.45, 1.2, 0.31, 0.06, 0.2, 0.012, '#e74c3c'); g.box(0, 0.031, 0.65, 1.6, 0.005, 0.5, '#666'); break;
    case 'school': g.box(0, 0, 0, 0.94, 0.03, 0.94, '#b9b3a6'); g.box(0, 0.03, -0.3, 0.86, 0.4, 0.28, '#f0d48a', 1, 0.12, 0.14).box(-0.33, 0.03, 0.05, 0.2, 0.4, 0.5, '#f0d48a', 1, 0.12, 0.14);
      g.box(0, 0.43, -0.3, 0.9, 0.04, 0.32, '#1e8449'); g.box(0.16, 0.031, 0.2, 0.52, 0.006, 0.5, '#58a14a'); g.cyl(0.4, 0.03, 0.4, 0.012, 0.55, '#ddd', 4); g.box(0.46, 0.52, 0.4, 0.12, 0.07, 0.005, '#c0392b'); break;
    case 'univ': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#9fae84'); g.box(0, 0.03, -0.45, 1.5, 0.55, 0.6, '#e5d3b3', 1, 0.14, 0.16); for (let k = -2; k <= 2; k++) g.cyl(k * 0.18, 0.03, -0.1, 0.035, 0.5, '#f4f0e6', 8);
      g.box(0, 0.53, -0.12, 1.0, 0.06, 0.12, '#f4f0e6'); g.add(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#6c8ea4', 0, 0.58, -0.45); g.box(-0.55, 0.03, 0.45, 0.6, 0.6, 0.6, '#d4bf98', 1, 0.12, 0.15).box(0.55, 0.03, 0.45, 0.6, 0.8, 0.6, '#c7d3dc', 2, 0.12, 0.15); g.box(0, 0.031, 0.4, 0.4, 0.006, 1.0, '#d8cfbe'); break;
    case 'drain': g.box(0, 0, 0, 0.94, 0.03, 0.94, '#9a9a90'); g.box(0, 0.03, -0.1, 0.6, 0.38, 0.5, '#7fb3d5', 2, 0.18, 0.18); g.box(0, 0.41, -0.1, 0.64, 0.05, 0.54, '#2471a3'); for (const x of [-0.25, 0, 0.25]) g.add(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), '#5d6d7e', x, 0.1, 0.33, 1, 1, 1, 0, 0, Math.PI / 2); break;
    case 'busstop': g.box(0, 0, 0, 0.5, 0.03, 0.5, '#b9b3a6'); g.cyl(-0.18, 0.03, -0.12, 0.018, 0.46, '#7f8c8d', 5); g.cyl(0.18, 0.03, -0.12, 0.018, 0.46, '#7f8c8d', 5); g.box(0, 0.49, -0.12, 0.46, 0.04, 0.3, '#1f4e8c'); g.box(0, 0.1, -0.2, 0.34, 0.2, 0.02, '#9fd1ea'); g.box(0, 0.18, 0.12, 0.2, 0.1, 0.16, '#2e4053'); g.cyl(0.3, 0.03, 0.2, 0.012, 0.5, '#ccc', 4); g.box(0.3, 0.52, 0.2, 0.12, 0.12, 0.02, '#f2b134'); break;
    case 'dump': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#8a7f66'); g.add(new THREE.ConeGeometry(0.7, 0.55, 14), '#6e7c52', -0.3, 0.3, -0.2); g.add(new THREE.ConeGeometry(0.45, 0.4, 12), '#7a6a4a', 0.5, 0.23, 0.2); g.box(0.4, 0.03, -0.6, 0.55, 0.3, 0.4, '#7f8c8d', 1, 0.1, 0.12); g.box(-0.6, 0.03, 0.6, 0.4, 0.2, 0.3, '#2e86c1'); break;
    case 'recycle': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#a7b59a'); g.box(-0.2, 0.03, -0.25, 1.2, 0.5, 0.8, '#dfe6d6', 2, 0.14, 0.16); g.box(-0.2, 0.53, -0.25, 1.26, 0.05, 0.86, '#2e8b57'); g.cyl(0.55, 0.03, -0.4, 0.14, 0.9, '#b8c4b0', 12); for (const [x, c] of [[-0.6, '#2e86c1'], [-0.3, '#2ecc71'], [0, '#f2b134']]) g.box(x, 0.03, 0.6, 0.22, 0.3, 0.22, c); break;
    case 'sewage': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#9aa08c'); g.cyl(-0.45, 0.03, -0.35, 0.42, 0.16, '#6b8f9c', 20); g.cyl(-0.45, 0.19, -0.35, 0.36, 0.02, '#3b6e8a', 20); g.cyl(0.5, 0.03, -0.35, 0.42, 0.16, '#6b8f9c', 20); g.cyl(0.5, 0.19, -0.35, 0.36, 0.02, '#3b6e8a', 20);
      g.box(0, 0.03, 0.5, 1.5, 0.4, 0.5, '#cfd8dc', 2, 0.14, 0.16); g.box(0, 0.43, 0.5, 1.56, 0.05, 0.56, '#4a7a60'); g.cyl(0.65, 0.43, 0.5, 0.09, 0.5, '#b0bec5', 10); break;
    case 'factory': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#8d8a80'); g.box(-0.2, 0.03, -0.2, 1.3, 0.55, 1.0, '#c9a46a', 2, 0.16, 0.18); g.gable(-0.2, 0.58, -0.2, 1.36, 1.06, 0.28, '#7c5a36');
      g.cyl(0.6, 0.03, -0.45, 0.13, 1.5, '#b6aa9c', 12, 0, 0.1); g.cyl(0.6, 1.45, -0.45, 0.1, 0.1, '#c0392b', 12); g.box(0.55, 0.03, 0.55, 0.6, 0.3, 0.4, '#e0b84a'); g.box(-0.7, 0.03, 0.62, 0.5, 0.22, 0.4, '#5b7ea4'); break;
    case 'supplies': g.box(0, 0, 0, 0.96, 0.03, 0.96, '#b9b3a6'); g.box(0, 0.03, -0.05, 0.8, 0.4, 0.62, '#e8c9a0', 1, 0.14, 0.16); g.box(0, 0.43, -0.05, 0.86, 0.05, 0.68, '#8e44ad'); g.box(0, 0.2, 0.3, 0.7, 0.04, 0.2, '#6c3483'); g.box(-0.25, 0.03, 0.4, 0.2, 0.15, 0.15, '#c8935a').box(0.1, 0.03, 0.4, 0.2, 0.12, 0.15, '#a1887f'); break;
    case 'hardware': g.box(0, 0, 0, 0.96, 0.03, 0.96, '#b9b3a6'); g.box(0, 0.03, -0.05, 0.8, 0.4, 0.62, '#cfd8dc', 1, 0.14, 0.16); g.box(0, 0.43, -0.05, 0.86, 0.05, 0.68, '#e91e63'); g.box(0, 0.2, 0.3, 0.7, 0.04, 0.2, '#ad1457'); g.box(-0.25, 0.03, 0.4, 0.18, 0.2, 0.12, '#546e7a').box(0.15, 0.03, 0.4, 0.22, 0.14, 0.12, '#f5b041'); break;
    case 'depot': g.box(0, 0, 0, 1.9, 0.03, 1.9, '#9a9a90'); g.box(0, 0.03, -0.15, 1.6, 0.5, 1.1, '#b0bec5', 1, 0.1, 0.14); g.gable(0, 0.53, -0.15, 1.66, 1.16, 0.3, '#546e7a'); g.box(-0.35, 0.03, 0.42, 0.6, 0.42, 0.04, '#78909c').box(0.4, 0.03, 0.42, 0.6, 0.42, 0.04, '#78909c'); g.box(0.6, 0.03, 0.7, 0.4, 0.2, 0.3, '#c8935a'); break;
    case 'park': g.box(0, 0, 0, 0.98, 0.035, 0.98, '#5fa649'); g.box(0, 0.036, 0, 0.12, 0.004, 0.98, '#d8cfbe').box(0, 0.036, 0, 0.98, 0.004, 0.12, '#d8cfbe');
      for (const [a, b] of [[-0.28, -0.28], [0.28, 0.28], [0.3, -0.27], [-0.27, 0.3]]) { g.cyl(a, 0.03, b, 0.02, 0.16, '#6b4a2b', 5); g.add(new THREE.IcosahedronGeometry(0.14, 1), '#3f8f3a', a, 0.28, b); } g.cyl(0, 0.04, 0, 0.1, 0.03, '#bdc3c7', 12); break;
    case 'bigpark': g.box(0, 0, 0, 1.96, 0.035, 1.96, '#5fa649'); g.cyl(0.25, 0.031, 0.2, 0.5, 0.012, '#3fa9d6', 20); g.box(-0.6, 0.036, 0, 0.1, 0.004, 1.9, '#d8cfbe');
      for (let k = 0; k < 9; k++) { const a = k * 2.399, rr = 0.6 + (k % 3) * 0.12; g.cyl(Math.cos(a) * rr, 0.03, Math.sin(a) * rr, 0.025, 0.2, '#6b4a2b', 5); g.add(new THREE.IcosahedronGeometry(0.16 + (k % 2) * 0.04, 1), k % 3 ? '#3f8f3a' : '#2d7a3a', Math.cos(a) * rr, 0.34, Math.sin(a) * rr); }
      g.box(-0.3, 0.03, -0.6, 0.3, 0.2, 0.2, '#e9dccb').gable(-0.3, 0.23, -0.6, 0.3, 0.2, 0.1, '#b5523b'); break;
    case 'plaza': g.box(0, 0, 0, 0.98, 0.04, 0.98, '#d8cfbe'); g.cyl(0, 0.04, 0, 0.3, 0.08, '#bdc3c7', 16); g.cyl(0, 0.05, 0, 0.26, 0.075, '#4fb3e0', 16); g.cyl(0, 0.04, 0, 0.04, 0.35, '#ecf0f1', 8); g.add(new THREE.SphereGeometry(0.07, 8, 6), '#ecf0f1', 0, 0.42, 0);
      for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) { g.cyl(a, 0.04, b, 0.012, 0.3, '#333', 4); g.add(new THREE.IcosahedronGeometry(0.1, 0), '#3f8f3a', a, 0.42, b); } break;
    case 'clock': g.box(0, 0, 0, 0.98, 0.04, 0.98, '#d8cfbe'); g.box(0, 0.04, 0, 0.38, 2.0, 0.38, '#c97b4a', 0); for (let y = 0.3; y < 2; y += 0.3) g.box(0, 0.04 + y, 0, 0.4, 0.03, 0.4, '#f1e6d4');
      for (const [x, z, ry] of [[0, 0.2, 0], [0, -0.2, Math.PI], [0.2, 0, Math.PI / 2], [-0.2, 0, -Math.PI / 2]]) g.add(new THREE.CircleGeometry(0.13, 16), '#fdfcf5', x * 1.01, 1.82, z * 1.01, 1, 1, 1, ry);
      g.add(new THREE.ConeGeometry(0.3, 0.6, 4), '#2e5c4a', 0, 2.34, 0, 1, 1, 1, Math.PI / 4); g.add(new THREE.SphereGeometry(0.05, 8, 6), '#f1c40f', 0, 2.68, 0); break;
    case 'stadium': g.box(0, 0, 0, 1.98, 0.04, 1.98, '#8d8a80'); g.add(new THREE.CylinderGeometry(0.95, 0.85, 0.5, 28, 1, true), '#d5d8dc', 0, 0.29, 0, 1, 1, 0.8); g.add(new THREE.CylinderGeometry(0.97, 0.97, 0.06, 28, 1, true), '#c0392b', 0, 0.55, 0, 1, 1, 0.8);
      g.add(new THREE.CylinderGeometry(0.78, 0.78, 0.02, 28), '#4f9a3c', 0, 0.06, 0, 1, 1, 0.72); g.box(0, 0.075, 0, 0.9, 0.003, 0.01, '#fff'); g.add(new THREE.TorusGeometry(0.12, 0.006, 4, 20), '#fff', 0, 0.075, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      for (const [a, b] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) { g.cyl(a, 0.04, b, 0.025, 1.1, '#aaa', 5); g.box(a, 1.14, b, 0.18, 0.1, 0.04, '#fffbe0'); } break;
    case 'tvt': g.box(0, 0, 0, 0.98, 0.04, 0.98, '#d8cfbe'); g.cyl(0, 0.04, 0, 0.17, 4.6, '#dfe3e6', 12, 0, 0.09); g.add(new THREE.SphereGeometry(0.34, 18, 12), '#7fa4c2', 0, 3.9, 0, 1, 0.75, 1, 0, 2);
      g.cyl(0, 4.12, 0, 0.36, 0.06, '#e6e6e6', 18); g.cyl(0, 4.6, 0, 0.02, 1.1, '#f0f0f0', 5); for (let k = 0; k < 3; k++) { const a = k * 2.094; g.add(new THREE.CylinderGeometry(0.04, 0.12, 1.2, 6), '#cfd4d8', Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2, 1, 1, 1, 0, 0, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); } break;
    case 'ferris': g.box(0, 0, 0, 1.98, 0.04, 1.98, '#d8cfbe'); for (const z of [-0.12, 0.12]) { g.add(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 6), '#ecf0f1', -0.38, 0.85, z, 1, 1, 1, 0, 0, 0, -0.42); g.add(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 6), '#ecf0f1', 0.38, 0.85, z, 1, 1, 1, 0, 0, 0, 0.42); }
      g.box(0.6, 0.04, 0.6, 0.4, 0.22, 0.3, '#e74c3c').box(-0.6, 0.04, 0.6, 0.35, 0.2, 0.25, '#f1c40f'); break;
  }
  return g.build();
}
// Bahagian berputar: bilah turbin & roda gergasi
export function rotorGeo() { const g = new GB(); for (let k = 0; k < 3; k++) g.add(new THREE.BoxGeometry(0.05, 0.75, 0.015), '#f8f8f8', Math.cos(k * 2.094 + Math.PI / 2) * 0.37, Math.sin(k * 2.094 + Math.PI / 2) * 0.37, 0, 1, 1, 1, 0, 0, 0, k * 2.094); g.add(new THREE.SphereGeometry(0.05, 8, 6), '#ddd'); return g.build(); }
export function wheelGeo() {
  const g = new GB(); g.add(new THREE.TorusGeometry(0.75, 0.025, 6, 40), '#ecf0f1'); g.add(new THREE.TorusGeometry(0.55, 0.012, 4, 32), '#ecf0f1');
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.add(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 3), '#dfe6e9', Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0, 1, 1, 1, 0, 0, 0, a - Math.PI / 2); }
  g.cyl(0, -0.15, 0, 0.06, 0.3, '#bbb', 8); return g.build();
}
export function cabinGeo() { const g = new GB(); const cols = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71']; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.box(Math.cos(a) * 0.75, Math.sin(a) * 0.75 - 0.08, 0, 0.09, 0.09, 0.11, cols[k % 4]); } return g.build(); }
// Lampu (untuk malam) pada roda gergasi & menara
export function wheelLightsGeo() { const g = new GB(); g.add(new THREE.TorusGeometry(0.75, 0.03, 4, 40), '#ffffff'); g.add(new THREE.TorusGeometry(0.55, 0.018, 4, 32), '#ffffff'); return g.build(); }

// ---------- Jalan: geometri ikut topeng sambungan (1=N(-z),2=E(+x),4=S(+z),8=W(-x)) ----------
export function roadGeo(mask, bridge = false) {
  const g = new GB(), sw = 0.15, y = 0.02, asph = '#4a4d52', side = bridge ? '#9fa3a6' : '#b9b5ab', line = '#f4f4f0', yel = '#f2c94c';
  g.box(0, bridge ? -0.18 : 0, 0, 1, bridge ? 0.2 : y, 1, asph);
  const conn = [mask & 1, mask & 2, mask & 4, mask & 8].map(Boolean), cnt = conn.filter(Boolean).length;
  const sideBox = (x, z, w, d) => g.box(x, y, z, w, 0.035, d, side);
  // bucu sentiasa ada kaki lima
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) sideBox(a * (0.5 - sw / 2), b * (0.5 - sw / 2), sw, sw);
  if (!conn[0]) sideBox(0, -0.5 + sw / 2, 1 - sw * 2, sw); if (!conn[2]) sideBox(0, 0.5 - sw / 2, 1 - sw * 2, sw);
  if (!conn[1]) sideBox(0.5 - sw / 2, 0, sw, 1 - sw * 2); if (!conn[3]) sideBox(-0.5 + sw / 2, 0, sw, 1 - sw * 2);
  const dash = (x0, z0, x1, z1, col) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.2)); for (let i = 0; i < n; i++) { const t = (i + 0.25) / n, t2 = (i + 0.75) / n; const ax = x0 + (x1 - x0) * t, az = z0 + (z1 - z0) * t, bx = x0 + (x1 - x0) * t2, bz = z0 + (z1 - z0) * t2;
    g.box((ax + bx) / 2, y + 0.001, (az + bz) / 2, Math.max(Math.abs(bx - ax), 0.025), 0.003, Math.max(Math.abs(bz - az), 0.025), col); } };
  if (cnt === 2 && conn[0] && conn[2]) dash(0, -0.5, 0, 0.5, line);
  else if (cnt === 2 && conn[1] && conn[3]) dash(-0.5, 0, 0.5, 0, line);
  else if (cnt >= 3) { // lintasan pejalan kaki & garisan berhenti
    const zebra = (x, z, horiz) => { for (let k = -2; k <= 2; k++) g.box(x + (horiz ? k * 0.12 : 0), y + 0.001, z + (horiz ? 0 : k * 0.12), horiz ? 0.06 : 0.1, 0.003, horiz ? 0.1 : 0.06, line); };
    if (conn[0]) zebra(0, -0.38, true); if (conn[2]) zebra(0, 0.38, true); if (conn[1]) zebra(0.38, 0, false); if (conn[3]) zebra(-0.38, 0, false);
  } else if (cnt === 2) { // selekoh
    const pts = []; if (conn[0]) pts.push([0, -0.5]); if (conn[1]) pts.push([0.5, 0]); if (conn[2]) pts.push([0, 0.5]); if (conn[3]) pts.push([-0.5, 0]);
    dash(pts[0][0], pts[0][1], 0, 0, yel); dash(0, 0, pts[1][0], pts[1][1], yel);
  } else if (cnt === 1) { const d = conn[0] ? [0, -0.5] : conn[1] ? [0.5, 0] : conn[2] ? [0, 0.5] : [-0.5, 0]; dash(d[0], d[1], d[0] * 0.2, d[1] * 0.2, line); }
  if (bridge) { // tiang & penghadang jambatan
    g.box(0, -1.6, 0, 0.16, 1.45, 0.16, '#8e9498');
    if (!conn[0]) g.box(0, 0.06, -0.48, 1, 0.08, 0.03, '#d0d3d4'); if (!conn[2]) g.box(0, 0.06, 0.48, 1, 0.08, 0.03, '#d0d3d4');
    if (!conn[1]) g.box(0.48, 0.06, 0, 0.03, 0.08, 1, '#d0d3d4'); if (!conn[3]) g.box(-0.48, 0.06, 0, 0.03, 0.08, 1, '#d0d3d4');
  }
  return g.build();
}

// ---------- Pokok ----------
export function treeGeo(kind) {
  const g = new GB();
  if (kind === 0) { g.cyl(0, 0, 0, 0.025, 0.22, '#6b4a2b', 5); g.add(new THREE.IcosahedronGeometry(0.17, 0), '#ffffff', 0, 0.32, 0); g.add(new THREE.IcosahedronGeometry(0.12, 0), '#e8f0e0', 0.06, 0.44, 0.03); }
  else if (kind === 1) { g.cyl(0, 0, 0, 0.025, 0.12, '#6b4a2b', 5); g.add(new THREE.ConeGeometry(0.16, 0.34, 7), '#ffffff', 0, 0.27, 0); g.add(new THREE.ConeGeometry(0.11, 0.26, 7), '#e8f0e0', 0, 0.46, 0); }
  else { // kelapa
    for (let k = 0; k < 4; k++) g.add(new THREE.CylinderGeometry(0.02, 0.026, 0.16, 5), '#8b6b47', k * 0.03, 0.08 + k * 0.15, 0, 1, 1, 1, 0, 0, 0, -0.18);
    for (let k = 0; k < 6; k++) { const a = k * 1.047; g.add(new THREE.ConeGeometry(0.05, 0.36, 4), '#ffffff', 0.12 + Math.cos(a) * 0.13, 0.6, Math.sin(a) * 0.13, 1, 0.25, 1, -a, 0, 0, Math.PI / 2 - 0.35); }
  }
  return g.build();
}

// ---------- Kereta ----------
export function carGeo(kind = 0) {
  const g = new GB();
  if (kind === 0) { g.box(0, 0.025, 0, 0.11, 0.05, 0.22, '#ffffff'); g.box(0, 0.075, -0.01, 0.1, 0.045, 0.12, '#ffffff'); g.box(0, 0.076, 0.052, 0.098, 0.04, 0.005, '#223'); g.box(0, 0.076, -0.072, 0.098, 0.04, 0.005, '#223'); }
  else if (kind === 1) { g.box(0, 0.03, 0, 0.12, 0.13, 0.32, '#ffffff'); g.box(0, 0.11, 0.161, 0.1, 0.04, 0.004, '#223'); g.box(0.061, 0.11, 0, 0.004, 0.04, 0.26, '#223'); g.box(-0.061, 0.11, 0, 0.004, 0.04, 0.26, '#223'); }
  else { g.box(0, 0.03, 0.08, 0.12, 0.08, 0.08, '#ffffff'); g.box(0, 0.03, -0.05, 0.13, 0.12, 0.2, '#ecf0f1'); }
  for (const [a, b] of [[-0.055, 0.07], [0.055, 0.07], [-0.055, -0.07], [0.055, -0.07]]) g.add(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), '#111', a, 0.022, b, 1, 1, 1, 0, 0, 0, Math.PI / 2);
  return g.build();
}
export function carLightGeo() { const g = new GB(); g.box(-0.035, 0.035, 0.112, 0.025, 0.015, 0.005, '#fff7d6').box(0.035, 0.035, 0.112, 0.025, 0.015, 0.005, '#fff7d6'); g.box(-0.04, 0.04, -0.112, 0.025, 0.015, 0.005, '#ff2a1a').box(0.04, 0.04, -0.112, 0.025, 0.015, 0.005, '#ff2a1a'); return g.build(); }

// Tiang lampu jalan
export function lampGeo() { const g = new GB(); g.cyl(0, 0, 0, 0.012, 0.42, '#3d4247', 5); g.box(0.05, 0.41, 0, 0.12, 0.015, 0.02, '#3d4247'); return g.build(); }
export function lampHeadGeo() { const g = new GB(); g.box(0.1, 0.395, 0, 0.05, 0.012, 0.03, '#ffffff'); return g.build(); }
// Runtuhan selepas kebakaran
export function rubbleGeo() { const g = new GB(); g.box(0, 0, 0, 0.9, 0.03, 0.9, '#5a514a'); const r = rng(9); for (let k = 0; k < 9; k++) g.box((r() - 0.5) * 0.6, 0.03, (r() - 0.5) * 0.6, 0.12 + r() * 0.15, 0.04 + r() * 0.12, 0.1 + r() * 0.15, r() < 0.5 ? '#3b3632' : '#6e6259'); return g.build(); }
// Pembinaan (perancah) semasa bangunan baru tumbuh
export function craneGeo() { const g = new GB(); g.box(0, 0, 0, 0.9, 0.03, 0.9, '#c9a96b'); g.box(0.3, 0.03, 0.3, 0.05, 1.0, 0.05, '#f1c40f'); g.box(0.1, 1.0, 0.3, 0.6, 0.04, 0.04, '#f1c40f'); g.box(-0.1, 0.03, -0.1, 0.5, 0.2, 0.5, '#bdc3c7'); return g.build(); }

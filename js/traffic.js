// Trafik: kereta, bas & lori bergerak atas jalan (pandu sebelah kiri seperti di Malaysia).
import * as THREE from 'three';
import { N, RLV } from './data.js';
import { K } from './sim.js';
import { carGeo, carLightGeo } from './models.js';
import { kit, CARS, CAR_LIST } from './kit.js';

const COLS = ['#e74c3c', '#ecf0f1', '#2c3e50', '#3498db', '#95a5a6', '#f1c40f', '#1abc9c', '#8e44ad', '#d35400', '#bdc3c7', '#16a085', '#c0392b'];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

export class Traffic {
  constructor(sim, scene, cap = 140) {
    this.sim = sim; this.cap = cap; this.cars = []; this.roads = []; this.byComp = {}; this.ver = -1; this.spawnAcc = 0;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 });
    this.useKit = kit.ready;
    this.meshes = (this.useKit ? CAR_LIST.map((n) => kit.geo['car/' + n]) : [0, 1, 2].map((k) => carGeo(k))).map((geo) => { const m = new THREE.InstancedMesh(geo, this.useKit ? kit.mat.car : mat, cap); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; });
    for (const m of this.meshes) { m.setColorAt(0, _c.set('#fff')); }
    this.lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.lights = new THREE.InstancedMesh(carLightGeo(), this.lightMat, cap * 3); this.lights.count = 0; this.lights.frustumCulled = false; scene.add(this.lights);
    this.density = new Float32Array(N * N);
  }
  setCap(c) { this.cap = Math.min(c, 140); while (this.cars.length > this.cap) this.cars.pop(); }
  refresh() { // senarai petak jalan ikut komponen
    const s = this.sim; this.roads = []; this.byComp = {};
    for (let i = 0; i < N * N; i++) if (s.kind[i] === K.ROAD) { this.roads.push(i); (this.byComp[s.comp[i]] ||= []).push(i); }
    this.cars = this.cars.filter((c) => c.path.every((i) => s.kind[i] === K.ROAD));
  }
  // Laluan pintar: Dijkstra; kos petak = 1/kelajuan jalan + penalti kesesakan (elak jalan sesak, utamakan jalan besar)
  path(a, b) {
    const s = this.sim, cost = new Map([[a, 0]]), prev = new Map([[a, -1]]), heap = [[0, a]], done = new Set(); let it = 0;
    const push = (e) => { heap.push(e); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    while (heap.length && it++ < 2500) {
      const [c, i] = pop(); if (done.has(i)) continue; done.add(i); if (i === b) break; const x = i % N, z = (i / N) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue; const j = nz * N + nx; if (s.kind[j] !== K.ROAD || done.has(j)) continue;
        const rl = RLV[s.rlvl[j] || 1], nc = c + 1 / rl.sp + (s.traf[j] * 2.5 + (this.density[j] || 0) * 0.35) / rl.cap; if (nc < (cost.get(j) ?? 1e9)) { cost.set(j, nc); prev.set(j, i); push([nc, j]); } }
    }
    if (!prev.has(b)) return null; const p = []; for (let i = b; i !== -1; i = prev.get(i)) p.push(i); return p.reverse();
  }
  makePts(path) { // titik sempadan petak + ofset lorong kiri
    const pts = [], c = (i) => [(i % N) - N / 2 + 0.5, ((i / N) | 0) - N / 2 + 0.5];
    for (let k = 0; k < path.length - 1; k++) {
      const [ax, az] = c(path[k]), [bx, bz] = c(path[k + 1]), fx = bx - ax, fz = bz - az;
      const lx = fz, lz = -fx; // kiri
      if (k === 0) pts.push([ax + lx * 0.2, az + lz * 0.2]);
      pts.push([(ax + bx) / 2 + lx * 0.2, (az + bz) / 2 + lz * 0.2]);
      if (k === path.length - 2) pts.push([bx + lx * 0.2, bz + lz * 0.2]);
    }
    return pts;
  }
  spawn() {
    const comps = Object.values(this.byComp).filter((r) => r.length > 4); if (!comps.length) return;
    const r = comps[(Math.random() * comps.length) | 0], a = r[(Math.random() * r.length) | 0];
    let b = a; for (let t = 0; t < 6; t++) { const c = r[(Math.random() * r.length) | 0]; const d = Math.abs((c % N) - (a % N)) + Math.abs(((c / N) | 0) - ((a / N) | 0)); if (d > 4 && d < 34) { b = c; break; } }
    if (b === a) return; const p = this.path(a, b); if (!p || p.length < 3) return;
    const rr = Math.random(), ind = this.sim.jobsI / Math.max(1, this.sim.pop + this.sim.jobsI);
    const kind = rr < 0.08 && this.sim.pop > 400 ? 1 : rr < 0.08 + 0.12 + ind * 0.3 ? 2 : 0;
    const model = this.useKit ? CAR_LIST.indexOf(CARS[kind][(Math.random() * CARS[kind].length) | 0]) : kind;
    const col = this.useKit ? '#ffffff' : kind === 1 ? (Math.random() < 0.5 ? '#f1c40f' : '#2e86c1') : kind === 2 ? (Math.random() < 0.6 ? '#ecf0f1' : '#e67e22') : COLS[(Math.random() * COLS.length) | 0];
    this.cars.push({ path: p, pts: this.makePts(p), k: 0, t: 0, kind, model, col: new THREE.Color(col), sp: (kind === 0 ? 1.5 : 1.1) * (0.85 + Math.random() * 0.3), h: null });
  }
  update(dt, night, visible = true) {
    const s = this.sim;
    if (s.netVer !== this.ver) { this.ver = s.netVer; this.refresh(); }
    const target = Math.min(this.cap, Math.round(s.pop / 22 + (s.jobsC + s.jobsI) / 40));
    this.spawnAcc += dt; while (this.spawnAcc > 0.15) { this.spawnAcc -= 0.15; if (this.cars.length < target) this.spawn(); }
    if (this.cars.length > target + 5) this.cars.length = target;
    this.density.fill(0);
    for (const c of this.cars) { const i = c.path[Math.min(c.path.length - 1, Math.floor((c.k + c.t) / 1))]; if (i !== undefined) this.density[i] += 1; }
    const counts = this.meshes.map(() => 0); let li = 0;
    for (let n = this.cars.length - 1; n >= 0; n--) {
      const c = this.cars[n];
      const ti = c.path[Math.min(c.path.length - 1, c.k)]; const rl = RLV[s.rlvl[ti] || 1]; const cong = Math.min(1, (this.density[ti] || 0) / (4 * rl.cap));
      let move = c.sp * rl.sp * dt * (1 - cong * 0.6);
      while (move > 0 && c.k < c.pts.length - 1) {
        const a = c.pts[c.k], b = c.pts[c.k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001, rem = (1 - c.t) * L;
        if (move < rem) { c.t += move / L; move = 0; } else { move -= rem; c.k++; c.t = 0; }
      }
      if (c.k >= c.pts.length - 1) { this.cars.splice(n, 1); continue; }
      const a = c.pts[c.k], b = c.pts[c.k + 1], x = a[0] + (b[0] - a[0]) * c.t, z = a[1] + (b[1] - a[1]) * c.t;
      const hd = Math.atan2(b[0] - a[0], b[1] - a[1]);
      if (c.h === null) c.h = hd; let d = hd - c.h; d = Math.atan2(Math.sin(d), Math.cos(d)); c.h += d * Math.min(1, dt * 10);
      if (!visible) continue;
      const m = this.meshes[c.model], id = counts[c.model]++;
      _q.setFromAxisAngle(_y, c.h); _p.set(x, this.useKit ? 0.02 : 0.035, z); _m.compose(_p, _q, _s);
      m.setMatrixAt(id, _m); m.setColorAt(id, c.col);
      if (night > 0.3 && li < this.lights.instanceMatrix.count) this.lights.setMatrixAt(li++, _m);
    }
    this.meshes.forEach((m, k) => { m.count = counts[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    this.lights.count = li; this.lights.instanceMatrix.needsUpdate = true;
    // kesesakan ke simulasi (purata licin)
    for (let i = 0; i < N * N; i++) s.traf[i] = s.traf[i] * 0.98 + Math.min(1, this.density[i] / 3) * 0.02;
  }
}

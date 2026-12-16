// Pejalan kaki: figura kecil berjalan di tepi jalan (dilukis instanced, ringan untuk phone).
import * as THREE from 'three';
import { N } from './data.js';
import { K } from './sim.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const SHIRT = ['#e74c3c', '#3498db', '#f1c40f', '#27ae60', '#e67e22', '#9b59b6', '#ecf0f1', '#1abc9c'];
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function figureGeo() { // badan (silinder) + kepala (sfera), warna bucu: baju putih (diwarnakan instance), kulit
  const body = new THREE.CylinderGeometry(0.03, 0.035, 0.11, 6).translate(0, 0.075, 0), head = new THREE.SphereGeometry(0.03, 6, 5).translate(0, 0.16, 0), legs = new THREE.CylinderGeometry(0.026, 0.026, 0.05, 5).translate(0, 0.025, 0);
  const col = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const parts = [col(body, '#ffffff'), col(head, '#e0b48a'), col(legs, '#34495e')].map((g) => g.toNonIndexed());
  let tot = 0; for (const g of parts) tot += g.attributes.position.count; const pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), cl = new Float32Array(tot * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); cl.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return r;
}
export class Peds {
  constructor(sim, scene, cap = 90) {
    this.sim = sim; this.cap = cap; this.list = []; this.ver = -1;
    this.mesh = new THREE.InstancedMesh(figureGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), cap); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.setColorAt(0, _c.set('#fff')); scene.add(this.mesh); this.scene = scene;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
  setCap(c) { this.cap = Math.min(c, this.mesh.instanceMatrix.count); while (this.list.length > this.cap) this.list.pop(); }
  nbrs(i) { const s = this.sim, x = i % N, z = (i / N) | 0, o = []; for (const [dx, dz] of NB) { const nx = x + dx, nz = z + dz; if (nx >= 0 && nz >= 0 && nx < N && nz < N && s.kind[nz * N + nx] === K.ROAD && s.terr[nz * N + nx] !== 1) o.push(nz * N + nx); } return o; }
  spawn() {
    const s = this.sim, tries = 30; for (let t = 0; t < tries; t++) { const i = (Math.random() * N * N) | 0; if (s.kind[i] !== K.ROAD || s.terr[i] === 1) continue; const nb = this.nbrs(i); if (!nb.length) continue;
      this.list.push({ a: i, b: nb[(Math.random() * nb.length) | 0], t: Math.random(), sp: 0.22 + Math.random() * 0.12, side: Math.random() < 0.5 ? -1 : 1, col: new THREE.Color(SHIRT[(Math.random() * SHIRT.length) | 0]), ph: Math.random() * 6 }); return; }
  }
  update(dt, night) {
    const s = this.sim; if (s.netVer !== this.ver) { this.ver = s.netVer; this.list = this.list.filter((p) => s.kind[p.a] === K.ROAD && s.kind[p.b] === K.ROAD); }
    const target = night > 0.6 ? 0 : Math.min(this.cap, Math.round(s.pop / 35)); this.sp = (this.sp || 0) + dt; while (this.sp > 0.3) { this.sp -= 0.3; if (this.list.length < target) this.spawn(); else if (this.list.length > target) this.list.pop(); }
    let n = 0;
    for (const p of this.list) {
      p.t += p.sp * dt; if (p.t >= 1) { p.t -= 1; const prev = p.a; p.a = p.b; const nb = this.nbrs(p.a), fw = nb.filter((j) => j !== prev), pick = fw.length ? fw : nb; if (!pick.length) { p.t = 0; continue; } const st = p.a + (p.a - prev); p.b = pick.includes(st) && Math.random() < 0.7 ? st : pick[(Math.random() * pick.length) | 0]; p.side = Math.random() < 0.1 ? -p.side : p.side; }
      const ax = (p.a % N) - N / 2 + 0.5, az = ((p.a / N) | 0) - N / 2 + 0.5, bx = (p.b % N) - N / 2 + 0.5, bz = ((p.b / N) | 0) - N / 2 + 0.5, fx = bx - ax, fz = bz - az;
      const x = ax + fx * p.t + fz * 0.4 * p.side, z = az + fz * p.t - fx * 0.4 * p.side; const bob = Math.abs(Math.sin(p.ph + p.t * 18)) * 0.012;
      _q.setFromAxisAngle(_y, Math.atan2(fx, fz)); _p.set(x, 0.03 + bob, z); _m.compose(_p, _q, _s); this.mesh.setMatrixAt(n, _m); this.mesh.setColorAt(n, p.col); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

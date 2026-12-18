// Paparan 3D bandar: bangunan (instanced), jalan, lampu jalan, pokok, lapisan zon/data, kursor, zarah, hujan, ikon masalah.
import * as THREE from 'three';
import { N, B, E, BLD, BKEYS } from './data.js';
import { K } from './sim.js';
import { T, rng } from './world.js';
import * as M from './models.js';
import { kit, zoneKit, roadKit } from './kit.js';
const { ZVARS } = M;

const ZP = 20; // piksel setiap petak pada kanvas zon (lebih tinggi = tepi lebih tajam)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
export const tw = (i) => [(i % N) - N / 2 + 0.5, ((i / N) | 0) - N / 2 + 0.5];
const hash = (i, k = 0) => { let h = (i * 374761393 + k * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ZCOL = ['', '#43c45a', '#3d8ff0', '#f2b134'];

export class CityView {
  constructor(scene, sim, gen, terrain, mats, q) {
    this.scene = scene; this.sim = sim; this.gen = gen; this.terrain = terrain; this.mats = mats; this.q = q;
    this.root = new THREE.Group(); scene.add(this.root);
    this.zpool = {}; this.slot = new Array(N * N).fill(null); this.prevKey = new Array(N * N).fill(''); this.anim = new Map();
    this.spec = new Map(); this.geoCache = {}; this.rotors = []; this.beacons = [];
    this.netVer = -1; this.treeVer = -1; this.lastSync = 0; this.night = 0; this.time = 0;
    this.lampHeadMat = new THREE.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.beaconMat = new THREE.MeshBasicMaterial({ color: '#ff3030', toneMapped: false });
    this.buildRoadsInit(); this.buildTrees(); this.buildOverlays(); this.buildCursor(); this.buildFX(); this.buildRain(); this.buildIcons();
    this.rubble = new THREE.InstancedMesh(M.rubbleGeo(), mats.plain, 300); this.rubble.count = 0; this.rubble.receiveShadow = true; this.root.add(this.rubble);
    // garis sempadan kawasan boleh bina
    const h = N / 2, bl = new THREE.BufferGeometry().setFromPoints([[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]].map(([x, z]) => new THREE.Vector3(x, 0.06, z)));
    this.border = new THREE.Line(bl, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })); this.root.add(this.border);
    this.syncAll();
  }
  dispose() { this.scene.remove(this.root); this.root.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }

  // ---------- Jalan ----------
  buildRoadsInit() {
    this.roadMesh = {}; this.roadGeo = {};
    this.lampPole = new THREE.InstancedMesh(M.lampGeo(), this.mats.plain, 1400); this.lampPole.count = 0; this.root.add(this.lampPole);
    this.median = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.07, 0.96), new THREE.MeshStandardMaterial({ color: '#4d7a4a', roughness: 0.9 }), 2400); this.median.count = 0; this.root.add(this.median);
    this.lampHead = new THREE.InstancedMesh(M.lampHeadGeo(), this.lampHeadMat, 1400); this.lampHead.count = 0; this.root.add(this.lampHead);
  }
  roadMask(i) { const s = this.sim, x = i % N, z = (i / N) | 0; let m = 0; const r = (xx, zz) => xx >= 0 && zz >= 0 && xx < N && zz < N && s.kind[zz * N + xx] === K.ROAD;
    if (r(x, z - 1)) m |= 1; if (r(x + 1, z)) m |= 2; if (r(x, z + 1)) m |= 4; if (r(x - 1, z)) m |= 8; return m; }
  syncRoads() {
    const s = this.sim, lists = {}; let nl = 0, nm = 0;
    for (let i = 0; i < N * N; i++) if (s.kind[i] === K.ROAD) {
      const br = s.terr[i] === T.WATER, key = (br ? 'b' : 'r') + this.roadMask(i); (lists[key] ||= []).push(i);
      const x = i % N, z = (i / N) | 0;
      const rl = s.rlvl[i] || 1, mk = this.roadMask(i);
      if (!br && rl >= 3 && (mk === 5 || mk === 10) && nm < 2400) { const [wx, wz] = tw(i); _q.setFromAxisAngle(_y, mk === 10 ? Math.PI / 2 : 0); _m.compose(_p.set(wx, 0.05, wz), _q, _s.set(1, 1, 1)); this.median.setMatrixAt(nm++, _m); }
      if (!br && rl >= 2 && nl < 1396) for (const o of [-0.43, 0.43]) { const [wx, wz] = tw(i); _q.setFromAxisAngle(_y, o > 0 ? 3 * Math.PI / 4 : -Math.PI / 4); _m.compose(_p.set(wx + o, 0.05, wz + o), _q, _s.set(1, 1, 1)); this.lampPole.setMatrixAt(nl, _m); this.lampHead.setMatrixAt(nl, _m); nl++; }
      else if (!br && (x + z) % 2 === 0 && nl < 1400) { const [wx, wz] = tw(i); _q.setFromAxisAngle(_y, -Math.PI / 4 + (((x >> 1) + z) % 2) * Math.PI); const o = (((x >> 1) + z) % 2) ? 0.43 : -0.43;
        _m.compose(_p.set(wx + o, 0.05, wz + o), _q, _s.set(1, 1, 1)); this.lampPole.setMatrixAt(nl, _m); this.lampHead.setMatrixAt(nl, _m); nl++; }
    }
    for (const k in this.roadMesh) this.roadMesh[k].count = 0;
    for (const key in lists) {
      const arr = lists[key]; let m = this.roadMesh[key];
      if (!m || m.userData.cap < arr.length) {
        if (m) { this.root.remove(m); m.dispose(); }
        const rk = key[0] === 'r' ? roadKit(+key.slice(1)) : null; this.roadGeo[key] ||= rk || M.roadGeo(+key.slice(1), key[0] === 'b');
        m = new THREE.InstancedMesh(this.roadGeo[key], rk ? kit.mat.road : this.mats.plain, Math.max(32, arr.length * 2)); m.userData.cap = Math.max(32, arr.length * 2); m.receiveShadow = true; m.castShadow = key[0] === 'b'; this.roadMesh[key] = m; this.root.add(m);
      }
      arr.forEach((i, n) => { const [x, z] = tw(i); _m.makeTranslation(x, 0, z); m.setMatrixAt(n, _m); }); m.count = arr.length; m.instanceMatrix.needsUpdate = true;
    }
    this.median.count = nm; this.median.instanceMatrix.needsUpdate = true;
    this.lampPole.count = nl; this.lampHead.count = nl; this.lampPole.instanceMatrix.needsUpdate = true; this.lampHead.instanceMatrix.needsUpdate = true;
  }

  // ---------- Pokok ----------
  buildTrees() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.treeMeshes = [0, 1, 2].map((k) => { const m = new THREE.InstancedMesh(M.treeGeo(k), mat, 9000); m.count = 0; m.castShadow = true; m.receiveShadow = true; this.root.add(m); return m; });
    // pokok hiasan di luar grid (statik)
    this.decor = [[], [], []];
    const g = this.gen;
    for (let ez = 0; ez < E; ez++) for (let ex = 0; ex < E; ex++) {
      const gx = ex - B, gz = ez - B; if (gx >= 0 && gz >= 0 && gx < N && gz < N) continue;
      const t = g.tree[ez * E + ex]; if (!t) continue; const i = ez * E + ex;
      const n = this.q === 'low' ? 1 : 2;
      for (let k = 0; k < n; k++) { const x = ex - E / 2 + 0.15 + hash(i, k) * 0.7, z = ez - E / 2 + 0.15 + hash(i, k + 5) * 0.7; const kind = t === 9 ? 2 : (g.terr[i] === T.HILL && hash(i, 9) < 0.6) || t === 3 ? 1 : 0;
        this.decor[kind].push([x, this.terrain.heightAt(x + E / 2, z + E / 2), z, 0.8 + hash(i, k + 2) * 0.7, hash(i, k + 3)]); }
    }
  }
  syncTrees() {
    const s = this.sim, lists = this.decor.map((a) => a.slice());
    for (let i = 0; i < N * N; i++) { const t = s.tree[i]; if (!t || s.kind[i]) continue; const [cx, cz] = tw(i); const n = t === 9 ? 1 : 1 + (hash(i, 1) < 0.6 ? 1 : 0) + (this.q !== 'low' && hash(i, 2) < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) { const kind = t === 9 ? 2 : t === 3 ? 1 : 0; lists[kind].push([cx - 0.35 + hash(i, k + 11) * 0.7, s.terr[i] === T.HILL ? this.terrain.heightAt(cx + E / 2, cz + E / 2) : 0, cz - 0.35 + hash(i, k + 17) * 0.7, 0.75 + hash(i, k + 4) * 0.6, hash(i, k + 6)]); } }
    const greens = [['#4f9a3c', '#3f8a35', '#67a83f', '#2f7a3a', '#7aa63a'], ['#2f6b3a', '#3a7a44', '#265c35'], ['#4f9a3c', '#5aa640']];
    lists.forEach((arr, kind) => { const m = this.treeMeshes[kind]; const n = Math.min(arr.length, 9000);
      for (let j = 0; j < n; j++) { const [x, y, z, sc, r] = arr[j]; _q.setFromAxisAngle(_y, r * 6.28); _m.compose(_p.set(x, y, z), _q, _s.set(sc, sc * (0.9 + r * 0.3), sc)); m.setMatrixAt(j, _m); m.setColorAt(j, _c.set(greens[kind][(r * greens[kind].length) | 0])); }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }

  // ---------- Bangunan zon ----------
  pool(key, type, lvl, v, need) {
    let p = this.zpool[key];
    if (!p || p.cap < need) {
      const zk = p ? null : zoneKit(type, lvl, v); const geo = p ? p.mesh.geometry : zk ? zk.geo : M.zoneGeo(type, Math.min(lvl, 3), v), mat = p ? p.mesh.material : zk ? zk.mat : this.mats.arr; const cap = Math.max(16, need * 2);
      if (p) { this.root.remove(p.mesh); p.mesh.dispose(); }
      const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.shared = true; mesh.userData.kit = !!zk || !!(p && p.mesh.userData.kit); mesh.frustumCulled = false;
      mesh.setColorAt(0, _c.set('#fff')); p = this.zpool[key] = { mesh, cap, h: M.zoneHeight(type, lvl, v) }; this.root.add(mesh);
    }
    return p;
  }
  facing(i, s = 1) { // putaran supaya depan (+z) menghadap jalan
    const x = i % N, z = (i / N) | 0, S = this.sim, r = (xx, zz) => xx >= 0 && zz >= 0 && xx < N && zz < N && S.kind[zz * N + xx] === K.ROAD;
    for (let d = 0; d < s; d++) { if (r(x + d, z + s)) return 0; } for (let d = 0; d < s; d++) { if (r(x + s, z + d)) return Math.PI / 2; }
    for (let d = 0; d < s; d++) { if (r(x - 1, z + d)) return -Math.PI / 2; } for (let d = 0; d < s; d++) { if (r(x + d, z - 1)) return Math.PI; }
    return 0;
  }
  syncZones() {
    const s = this.sim, groups = {}; let nr = 0;
    for (let i = 0; i < N * N; i++) {
      if (s.kind[i] === K.RUBBLE) { const [x, z] = tw(i); _m.makeTranslation(x, 0, z); if (nr < 300) this.rubble.setMatrixAt(nr++, _m); }
      let key = '';
      if (s.kind[i] === K.ZONE && s.lvl[i]) { const t = s.zone[i], l = s.lvl[i], v = s.vari[i] % ZVARS[t][l]; key = `${t}_${l}_${v}`; (groups[key] ||= { t, l, v, list: [] }).list.push(i); }
      if (key !== this.prevKey[i]) { if (key && s.lvl[i] >= 1 && !this.initial) { this.anim.set(i, this.time); if (this.prevKey[i] === '') this.dust(i); } this.prevKey[i] = key; }
    }
    this.rubble.count = nr; this.rubble.instanceMatrix.needsUpdate = true;
    for (const k in this.zpool) this.zpool[k].mesh.count = 0;
    this.slot.fill(null);
    for (const key in groups) {
      const g = groups[key], p = this.pool(key, g.t, g.l, g.v, g.list.length), m = p.mesh;
      g.list.forEach((i, n) => {
        const [x, z] = tw(i); const rot = this.facing(i); _q.setFromAxisAngle(_y, rot); const a = this.anim.get(i); const sc = a !== undefined ? Math.min(1, (this.time - a) / 1.2) : 1;
        const hs = g.l > 3 ? (g.t === 3 ? 1.3 : [1, 1.12, 1.28][g.l - 4]) : 1; _m.compose(_p.set(x, 0, z), _q, _s.set(1, Math.max(0.02, sc) * hs, 1)); m.setMatrixAt(n, _m);
        const h = hash(i, s.vari[i]); let col = m.userData.kit ? _c.setHSL(0.1 + h * 0.08, 0.1, 0.9 + h * 0.1) : _c.setHSL(0.08 + h * 0.5, 0.25, 0.86 + h * 0.14);
        if (!s.pow[i] || !s.wat[i] || s.flood[i] > 0) col = _c.set('#9a9a9a');
        if (this.mode) { const cv = this.mode === 'util' ? (s.pow[i] && s.wat[i] ? 1 : 0) : s.cov[this.mode] ? s.cov[this.mode][i] : -1; if (cv >= 0) col = cv > 0.05 ? _c.set('#f4fff2') : _c.set('#e0584c'); } // lapisan liputan: merah = tiada liputan if (s.fire[i] > 0) col = _c.set('#5a4a40');
        m.setColorAt(n, col); this.slot[i] = { m, n, rot };
      });
      m.count = g.list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  animTick() { // animasi bangunan baru naik dari tanah
    for (const [i, t0] of this.anim) {
      const sl = this.slot[i], k = Math.min(1, (this.time - t0) / 1.2); if (!sl) { this.anim.delete(i); continue; }
      const e = 1 - Math.pow(1 - k, 3), [x, z] = tw(i); _q.setFromAxisAngle(_y, sl.rot); _m.compose(_p.set(x, 0, z), _q, _s.set(0.9 + 0.1 * e, Math.max(0.02, e), 0.9 + 0.1 * e)); sl.m.setMatrixAt(sl.n, _m); sl.m.instanceMatrix.needsUpdate = true;
      if (k >= 1) this.anim.delete(i);
    }
  }

  // ---------- Bangunan khas ----------
  geo(key) { return this.geoCache[key] ||= M.specialGeo(key); }
  syncSpecials() {
    const s = this.sim, seen = new Set();
    for (let a = 0; a < N * N; a++) {
      if (s.kind[a] !== K.BLD || s.own[a] !== a) continue; const key = BKEYS[s.bld[a] - 1], b = BLD[key]; seen.add(a);
      let g = this.spec.get(a);
      if (!g || g.userData.key !== key) {
        if (g) this.removeSpec(a);
        g = new THREE.Group(); g.userData.key = key; const sz = b.size, [x, z] = tw(a);
        g.position.set(x + (sz - 1) / 2, 0, z + (sz - 1) / 2); g.rotation.y = this.facing(a, sz);
        const mesh = new THREE.Mesh(this.geo(key), this.mats.arr); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.shared = true; g.add(mesh);
        if (key === 'wind') { const r = new THREE.Mesh(this.rotorGeo ||= M.rotorGeo(), this.mats.plain); r.position.set(0, 2.42, 0.2); r.castShadow = true; r.userData.shared = true; g.add(r); this.rotors.push({ o: r, sp: 2.2, a }); }
        if (key === 'ferris') { const w = new THREE.Group(); w.position.set(0, 1.0, 0); const wm = new THREE.Mesh(this.wheelG ||= M.wheelGeo(), this.mats.plain); wm.userData.shared = true; wm.castShadow = true; w.add(wm);
          const lt = new THREE.Mesh(this.wheelL ||= M.wheelLightsGeo(), new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false, transparent: true, opacity: 0 })); lt.userData.shared = true; lt.userData.nightGlow = true; w.add(lt);
          const cb = new THREE.Mesh(this.cabG ||= M.cabinGeo(), this.mats.plain); cb.userData.shared = true; w.add(cb); g.add(w); this.rotors.push({ o: w, sp: 0.25, a, cab: cb }); }
        const beacon = { coal: [[0.5, 2.48, -0.55]], tvt: [[0, 5.72, 0]], hosp: [], stadium: [] }[key];
        if (beacon) for (const p of beacon) { const bm = new THREE.Mesh(this.beaconG ||= new THREE.SphereGeometry(0.06, 8, 6), this.beaconMat); bm.position.set(...p); bm.userData.shared = true; g.add(bm); }
        if (key === 'stadium') for (const [px, pz] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) { const l = new THREE.Mesh(this.flood1 ||= new THREE.BoxGeometry(0.16, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: '#fffbe0', toneMapped: false, transparent: true, opacity: 0 })); l.position.set(px, 1.14, pz + Math.sign(-pz) * 0.03); l.userData.shared = true; l.userData.nightGlow = true; g.add(l); }
        this.spec.set(a, g); this.root.add(g);
      }
      g.traverse((o) => { if (o.isMesh && !o.userData.nightGlow && o.material !== this.beaconMat) o.visible = true; });
      const lv = s.blvl[a] || 1; // tahap bangunan: lebih besar + bintang emas di atas (nampak jelas bila naik taraf)
      if (g.userData.lv !== lv) { g.userData.lv = lv; g.scale.setScalar(1 + 0.12 * (lv - 1)); if (g.userData.pips) { g.remove(g.userData.pips); g.userData.pips = null; }
        if (lv > 1) { const pg = new THREE.Group(), box = new THREE.Box3().setFromObject(g.children[0]), top = (box.max.y - g.position.y) / g.scale.x + 0.22;
          for (let q = 0; q < lv; q++) { const m = new THREE.Mesh(this.pipG ||= new THREE.OctahedronGeometry(0.1), this.pipMat ||= new THREE.MeshBasicMaterial({ color: '#ffcf33', toneMapped: false })); m.userData.shared = true; m.position.set((q - (lv - 1) / 2) * 0.28, top, 0); m.userData.pip = true; pg.add(m); }
          g.add(pg); g.userData.pips = pg; } }
    }
    for (const a of [...this.spec.keys()]) if (!seen.has(a)) this.removeSpec(a);
  }
  removeSpec(a) { const g = this.spec.get(a); if (!g) return; this.root.remove(g); this.rotors = this.rotors.filter((r) => r.a !== a); this.spec.delete(a); }

  // ---------- Lapisan zon & data ----------
  buildOverlays() {
    const mk = (res, y, filt) => { const c = document.createElement('canvas'); c.width = c.height = res; const t = new THREE.CanvasTexture(c); t.magFilter = filt; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(N, N).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
      m.position.y = y; m.renderOrder = 2; this.root.add(m); return { c, x: c.getContext('2d'), t, m }; };
    this.zov = mk(N * ZP, 0.03, THREE.LinearFilter); this.dov = mk(N, 0.09, THREE.LinearFilter); this.dov.m.visible = false; this.dov.m.material.opacity = 0.7; this.mode = null;
    this.zov.m.material.toneMapped = true;
  }
  drawZoneTile(i) {
    const s = this.sim, P = ZP, x = (i % N) * P, z = ((i / N) | 0) * P, g = this.zov.x; g.clearRect(x, z, P, P);
    if (s.flood[i] > 0) { g.fillStyle = 'rgba(40,120,200,.75)'; g.fillRect(x, z, P, P); return; }
    if (s.kind[i] === K.ZONE && !s.lvl[i]) { g.fillStyle = ZCOL[s.zone[i]] + '66'; g.fillRect(x + 1, z + 1, P - 2, P - 2); g.strokeStyle = ZCOL[s.zone[i]] + 'dd'; g.lineWidth = 2; g.strokeRect(x + 2, z + 2, P - 4, P - 4); }
    else if (s.kind[i] === K.RUBBLE) { g.fillStyle = 'rgba(60,50,45,.8)'; g.fillRect(x, z, P, P); }
  }
  setMode(mode, extra = []) { this.mode = mode; this.dov.m.visible = !!mode; this.extraW = extra; this.whiteOut(!!mode); if (mode) this.drawData(); this.syncZones(); }
  // "White-out": bahan dunia ditukar jadi putih kapur supaya warna lapisan menonjol (bayang kekal)
  whiteOut(on) {
    const mats = new Set(), want = (o) => { if (!o.material || o.isPoints || o.isLine || o.renderOrder >= 2 || o.visible === false) return; for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial) mats.add(m); };
    this.root.traverse(want); for (const e of this.extraW || []) e.traverse(want);
    this.wsave = this.wsave || new Map();
    for (const m of mats) {
      if (on) { if (!this.wsave.has(m)) this.wsave.set(m, { c: m.color.clone(), map: m.map, em: m.emissiveMap, ei: m.emissiveIntensity, e: m.emissive ? m.emissive.clone() : null }); m.color.set(0xdde2e6); m.map = null; if ('emissiveMap' in m) { m.emissiveMap = null; m.emissive.set(0x1a1c1e); } m.needsUpdate = true; }
      else { const o = this.wsave.get(m); if (o) { m.color.copy(o.c); m.map = o.map; if ('emissiveMap' in m) { m.emissiveMap = o.em; m.emissiveIntensity = o.ei; if (o.e) m.emissive.copy(o.e); } m.needsUpdate = true; this.wsave.delete(m); } }
    }
  }
  drawData() {
    const s = this.sim, g = this.dov.x, img = g.createImageData(N, N), m = this.mode;
    const ramp = (v, good) => { v = Math.max(0, Math.min(1, v)); if (good) v = 1 - v; return [Math.round(60 + 195 * v), Math.round(200 - 150 * v), Math.round(80 - 40 * v)]; };
    for (let i = 0; i < N * N; i++) {
      let c = null, a = 170;
      if (m === 'util') { if (s.kind[i] === K.ZONE || s.kind[i] === K.BLD) c = s.pow[i] && s.wat[i] ? [70, 200, 90] : !s.pow[i] && !s.wat[i] ? [230, 60, 50] : !s.pow[i] ? [240, 200, 40] : [60, 140, 240]; else if (s.kind[i] === K.ROAD) c = s.comp[i] >= 0 ? [200, 200, 210] : null; }
      else if (m === 'lv') c = ramp(s.lv[i], true); else if (m === 'poll') c = ramp(s.poll[i] * 1.5); else if (m === 'crime') c = ramp(s.crime[i] * 1.5);
      else if (m === 'traf') { if (s.kind[i] === K.ROAD) c = ramp(s.traf[i] * 1.6); }
      else { const v = Math.min(1, s.cov[m][i]); c = [40 + 60 * (1 - v), 120 + 100 * v, 200 + 55 * v]; a = 60 + 160 * v; }
      if (s.terr[i] === T.WATER || s.terr[i] === T.HILL) c = null;
      if (s.kind[i] === K.ROAD && m !== 'traf' && m !== 'util') c = null;
      if (c) { img.data.set([...c, a], i * 4); }
    }
    g.putImageData(img, 0, 0); this.dov.t.needsUpdate = true;
  }

  // ---------- Kursor & pratonton ----------
  buildCursor() {
    const g = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2);
    this.hl = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), 900); this.hl.count = 0; this.hl.renderOrder = 3; this.hl.setColorAt(0, _c.set('#fff')); this.root.add(this.hl);
    this.ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false });
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), this.ghostMat); this.ghost.visible = false; this.root.add(this.ghost);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    this.ringFill = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.12, depthWrite: false }));
    this.ring.visible = this.ringFill.visible = false; this.ring.position.y = 0.1; this.ringFill.position.y = 0.095; this.root.add(this.ring, this.ringFill);
  }
  showTiles(list, color) { this.hl.count = Math.min(list.length, 900); list.slice(0, 900).forEach((i, n) => { const [x, z] = tw(i); _m.makeTranslation(x, 0.07, z); this.hl.setMatrixAt(n, _m); this.hl.setColorAt(n, _c.set(typeof color === 'function' ? color(i) : color)); });
    this.hl.instanceMatrix.needsUpdate = true; if (this.hl.instanceColor) this.hl.instanceColor.needsUpdate = true; }
  showGhost(key, x, z, ok) {
    if (!key) { this.ghost.visible = this.ring.visible = this.ringFill.visible = false; return; }
    const b = BLD[key], s = b.size; this.ghost.geometry = this.geo(key); this.ghost.visible = true;
    this.ghost.position.set(x - N / 2 + s / 2, 0.01, z - N / 2 + s / 2); this.ghostMat.color.set(ok ? '#ffffff' : '#ff5a4a');
    const r = b.r || 0; this.ring.visible = this.ringFill.visible = r > 0;
    if (r) { for (const o of [this.ring, this.ringFill]) { o.position.x = this.ghost.position.x; o.position.z = this.ghost.position.z; o.scale.setScalar(r); } }
  }

  // ---------- Zarah: api, asap, debu ----------
  buildFX() {
    const mk = (add, cap) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: { value: 600 } },
        vertexShader: `attribute vec4 col; attribute float size; varying vec4 vC; uniform float uScale; void main(){ vC=col; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/-mv.z; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor=vec4(vC.rgb, vC.a*smoothstep(0.5,0.1,d)); }` });
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; this.root.add(p); return { p, g, cap, list: [] }; };
    this.fxAdd = mk(true, 900); this.fxN = mk(false, 1400); this.emitAcc = 0;
  }
  puff(sys, x, y, z, vx, vy, vz, life, size, c0, c1, grow = 1.5) { if (sys.list.length < sys.cap) sys.list.push({ x, y, z, vx, vy, vz, life, max: life, size, c0, c1, grow }); }
  dust(i) { const [x, z] = tw(i); for (let k = 0; k < 6; k++) this.puff(this.fxN, x + (Math.random() - 0.5) * 0.7, 0.1, z + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.3, 0.25, (Math.random() - 0.5) * 0.3, 1.2, 0.35, [0.85, 0.8, 0.7, 0.55], [0.9, 0.88, 0.85, 0]); }
  emitters(dt) {
    const s = this.sim; this.emitAcc += dt; if (this.emitAcc < 0.06) return; const step = this.emitAcc; this.emitAcc = 0;
    for (let i = 0; i < N * N; i++) {
      if (s.fire[i] > 0) { const [x, z] = tw(i); const sz = s.kind[i] === K.BLD ? BLD[BKEYS[s.bld[i] - 1]].size : 1, cx = x + (sz - 1) / 2, cz = z + (sz - 1) / 2, h = 0.3 + (s.lvl[i] || 1) * 0.3;
        for (let k = 0; k < 3; k++) this.puff(this.fxAdd, cx + (Math.random() - 0.5) * 0.6 * sz, 0.1 + Math.random() * h, cz + (Math.random() - 0.5) * 0.6 * sz, (Math.random() - 0.5) * 0.2, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 0.7, 0.45, [1, 0.85, 0.3, 0.95], [1, 0.25, 0.05, 0], 0.4);
        this.puff(this.fxN, cx + (Math.random() - 0.5) * 0.4, h + 0.4, cz + (Math.random() - 0.5) * 0.4, 0.15, 0.7, 0.05, 3.5, 0.6, [0.2, 0.18, 0.17, 0.75], [0.35, 0.34, 0.33, 0], 3); }
      if (this.q === 'low' || Math.random() > step * 4) continue;
      if (s.kind[i] === K.BLD && s.own[i] === i && BKEYS[s.bld[i] - 1] === 'coal') { const [x, z] = tw(i); for (const [ox, oy, oz] of [[0.5, 2.5, -0.55], [0.5, 2.1, 0]]) { const p = new THREE.Vector3(ox, oy, oz); const g = this.spec.get(i); if (g) { p.applyEuler(g.rotation); p.add(g.position); } this.puff(this.fxN, p.x, p.y, p.z, 0.25, 0.45, 0.05, 4, 0.3, [0.72, 0.72, 0.72, 0.38], [0.85, 0.85, 0.85, 0], 4); } }
      if (s.kind[i] === K.ZONE && s.zone[i] === 3 && s.lvl[i] === 2 && s.vari[i] % 3 !== 1 && s.pow[i]) { const sl = this.slot[i]; if (!sl) continue; const [x, z] = tw(i); const p = new THREE.Vector3(s.vari[i] % 3 === 0 ? 0.32 : -0.25, 1.5, 0.3).applyAxisAngle(_y, sl.rot); this.puff(this.fxN, x + p.x, p.y, z + p.z, 0.2, 0.35, 0.05, 3, 0.18, [0.7, 0.7, 0.7, 0.32], [0.82, 0.82, 0.82, 0], 4); }
    }
  }
  fxTick(dt) {
    for (const sys of [this.fxAdd, this.fxN]) {
      const P = sys.g.attributes.position.array, C = sys.g.attributes.col.array, S = sys.g.attributes.size.array; let n = 0;
      for (let k = sys.list.length - 1; k >= 0; k--) { const p = sys.list[k]; p.life -= dt; if (p.life <= 0) { sys.list.splice(k, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      for (const p of sys.list) { const t = 1 - p.life / p.max; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; for (let j = 0; j < 4; j++) C[n * 4 + j] = p.c0[j] + (p.c1[j] - p.c0[j]) * t; S[n] = p.size * (1 + t * p.grow); n++; }
      sys.g.setDrawRange(0, n); sys.g.attributes.position.needsUpdate = sys.g.attributes.col.needsUpdate = sys.g.attributes.size.needsUpdate = true;
    }
  }
  // ---------- Hujan ----------
  buildRain() {
    const n = 1800, pos = new Float32Array(n * 6); this.rainD = []; for (let k = 0; k < n; k++) this.rainD.push([Math.random() * 40 - 20, Math.random() * 18, Math.random() * 40 - 20]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b8d4ea', transparent: true, opacity: 0.45 })); this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain); this.rainAmt = 0;
  }
  rainTick(dt, amt, center) {
    this.rain.visible = amt > 0.02; if (!this.rain.visible) return;
    const P = this.rain.geometry.attributes.position.array, n = Math.round(this.rainD.length * Math.min(1, amt));
    for (let k = 0; k < n; k++) { const d = this.rainD[k]; d[1] -= dt * 22; d[0] += dt * 3; if (d[1] < 0) { d[1] += 18; d[0] = Math.random() * 40 - 20; d[2] = Math.random() * 40 - 20; }
      const x = center.x + d[0], z = center.z + d[2]; P.set([x, d[1], z, x - 0.08, d[1] + 0.55, z], k * 6); }
    this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true;
  }
  // ---------- Ikon masalah (tiada letrik / air / jalan) ----------
  buildIcons() {
    const icon = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#d63031'; x.stroke(); draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const tex = [icon((x) => { x.fillStyle = '#f1c40f'; x.strokeStyle = '#7a5d00'; x.lineWidth = 2; x.beginPath(); x.moveTo(36, 10); x.lineTo(20, 36); x.lineTo(31, 36); x.lineTo(26, 54); x.lineTo(44, 27); x.lineTo(33, 27); x.closePath(); x.fill(); x.stroke(); }),
      icon((x) => { x.fillStyle = '#2e86de'; x.beginPath(); x.moveTo(32, 11); x.bezierCurveTo(44, 28, 46, 34, 46, 40); x.arc(32, 40, 14, 0, Math.PI); x.bezierCurveTo(18, 34, 20, 28, 32, 11); x.fill(); }),
      icon((x) => { x.fillStyle = '#636e72'; x.fillRect(22, 12, 20, 40); x.fillStyle = '#fff'; for (let k = 0; k < 3; k++) x.fillRect(30, 16 + k * 13, 4, 8); }),
      icon((x) => { x.fillStyle = '#2ecc71'; x.fillRect(18, 22, 28, 22); x.fillStyle = '#1e8449'; x.fillRect(18, 22, 28, 6); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(24, 34); x.lineTo(30, 40); x.lineTo(41, 27); x.stroke(); }),
      icon((x) => { x.fillStyle = '#f1c40f'; x.beginPath(); x.arc(32, 32, 17, 0, 7); x.fill(); x.strokeStyle = '#b7791f'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#8a5a00'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('$', 32, 40); }),
      icon((x) => { x.fillStyle = '#e67e22'; x.beginPath(); x.moveTo(32, 14); x.lineTo(50, 46); x.lineTo(14, 46); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(30, 24, 4, 12); x.fillRect(30, 39, 4, 4); }),
      icon((x) => { x.fillStyle = '#c0392b'; x.beginPath(); x.moveTo(32, 12); x.lineTo(50, 30); x.lineTo(44, 30); x.lineTo(44, 50); x.lineTo(20, 50); x.lineTo(20, 30); x.lineTo(14, 30); x.closePath(); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(26, 34); x.lineTo(38, 46); x.moveTo(38, 34); x.lineTo(26, 46); x.stroke(); }),
      icon((x) => { x.fillStyle = '#f9c80e'; x.beginPath(); x.arc(32, 36, 16, Math.PI, 0); x.closePath(); x.fill(); x.fillRect(14, 36, 36, 6); x.fillRect(28, 16, 8, 10); x.strokeStyle = '#8a6a00'; x.lineWidth = 2; x.strokeRect(14, 36, 36, 6); })];
    this.icons = tex.map((t, ti) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({ map: t, size: ti >= 4 ? 0.85 : 0.55, sizeAttenuation: true, transparent: true, alphaTest: 0.2, depthWrite: false, toneMapped: false })); p.frustumCulled = false; p.renderOrder = 6; this.root.add(p); return p; });
  }
  syncIcons() {
    const s = this.sim, L = [[], [], [], [], [], [], [], []];
    for (const k in s.queues) { const a = +k; if (s.readyCount(a) > 0 && s.prodKind(a)) { const [x, z] = tw(a); L[3].push(x + 0.5, 1.5, z + 0.5); } }
    for (let i = 0; i < N * N; i++) {
      if (s.kind[i] !== K.ZONE && !(s.kind[i] === K.BLD && s.own[i] === i)) continue;
      if (s.bi && s.kind[i] === K.ZONE && (s.bt[i] > 0 || s.biReady(i))) { const [bx, bz] = tw(i); (s.bt[i] > 0 ? L[5] : L[4]).push(bx + 0.5, [1.0, 2.3, 3.0, 4.6, 5.4, 6.2, 7.2][s.lvl[i]] + 0.4, bz + 0.5); }
      if (s.bi && s.kind[i] === K.ZONE && s.lvl[i]) { const [ax, az] = tw(i), ay = [1.0, 2.3, 3.0, 4.6, 5.4, 6.2, 7.2][s.lvl[i]] + 0.4; if (s.isAband(i)) L[6].push(ax + 0.5, ay + 0.9, az + 0.5); else if (s.upgReady(i)) L[7].push(ax + 0.5, ay + 0.9, az + 0.5); }
      const conn = s.connT && s.connT[i] >= 0;
      const hh = s.kind[i] === K.ZONE ? (s.zone[i] === 3 && s.lvl[i] === 4 ? 2.6 : [0.2, 0.8, 1.5, 3.2, 4, 4.8, 5.8][s.lvl[i]]) : 1.2;
      const [x, z] = tw(i);
      if (!conn) { if (s.kind[i] === K.ZONE && (i % 3 === 0 || s.lvl[i])) L[2].push(x, hh + 0.4, z); continue; }
      if (s.kind[i] === K.BLD && (BLD[BKEYS[s.bld[i] - 1]].pw || BLD[BKEYS[s.bld[i] - 1]].wt)) continue;
      if (!s.pow[i]) L[0].push(x, hh + 0.4, z); else if (!s.wat[i]) L[1].push(x, hh + 0.4, z);
    }
    this.icons.forEach((p, k) => { const a = L[k].slice(0, 1800); p.geometry.attributes.position.array.set(a); p.geometry.attributes.position.needsUpdate = true; p.geometry.setDrawRange(0, a.length / 3); });
  }
  setIconsVisible(v) { for (const p of this.icons) p.visible = v; }

  // ---------- Penyegerakan ----------
  syncAll() { this.initial = true; this.syncRoads(); this.netVer = this.sim.netVer; this.syncTrees(); this.syncZones(); this.syncSpecials(); for (let i = 0; i < N * N; i++) this.drawZoneTile(i); this.zov.t.needsUpdate = true; this.syncIcons(); this.initial = false; let t = 0; for (let i = 0; i < N * N; i++) if (this.sim.tree[i] && !this.sim.kind[i]) t += i; this.tsum = t; }
  // Lebuh raya serantau di tepi kiri peta (Mod Pembina): papak jalan + kenderaan bergerak
  makeHighway() {
    const g = new THREE.Group(), X = -(N / 2) - 1.9, LEN = N + 40;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, LEN), new THREE.MeshLambertMaterial({ color: 0x3f464e })); slab.position.set(X, 0.1, 0); slab.receiveShadow = true; g.add(slab);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4, LEN), new THREE.MeshLambertMaterial({ color: 0x5c8f3a })); skirt.position.set(X, -2.1, 0); g.add(skirt);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, LEN), new THREE.MeshBasicMaterial({ color: 0xf2c94c })); line.position.set(X, 0.37, 0); g.add(line);
    for (const dx of [-1.55, 1.55]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, LEN), new THREE.MeshBasicMaterial({ color: 0xdfe6ea })); e.position.set(X + dx, 0.37, 0); g.add(e); }
    const NC = 16, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.36, 1.1), new THREE.MeshLambertMaterial({ color: 0xffffff }), NC); const cols = [0xe74c3c, 0x3498db, 0xf1c40f, 0xecf0f1, 0x2ecc71, 0x9b59b6, 0xe67e22];
    this.hwCars = []; for (let k = 0; k < NC; k++) { const dir = k % 2 ? 1 : -1; this.hwCars.push({ z: (k / NC) * LEN - LEN / 2, v: 5 + (k * 7 % 5), dir, x: X + dir * 0.6 }); cars.setColorAt(k, _c.setHex(cols[k % cols.length])); }
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.0), new THREE.MeshLambertMaterial({ color: 0x3f464e })); ramp.position.set(-N / 2 - 0.35, 0.1, 0); ramp.visible = false; g.add(ramp); this.hwRamp = ramp;
    cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cars.frustumCulled = false; g.add(cars); this.hwMesh = cars; this.hwLen = LEN; this.hw = g; this.scene.add(g);
  }
  hwTick(dt) {
    const L = this.hwLen; this.hwCars.forEach((c, k) => { c.z += c.v * c.dir * dt; if (c.z > L / 2) c.z -= L; else if (c.z < -L / 2) c.z += L; _p.set(c.x, 0.55, c.z); _q.identity(); _s.set(1, 1, 1); _m.compose(_p, _q, _s); this.hwMesh.setMatrixAt(k, _m); }); this.hwMesh.instanceMatrix.needsUpdate = true;
  }
  update(dt, night, now) {
    this.time = now; this.night = night; const s = this.sim;
    if (!this.hw) this.makeHighway(); this.hw.visible = true; this.hwTick(dt); if (s.entry >= 0) { this.hwRamp.visible = true; this.hwRamp.position.z = s.entry - N / 2 + 0.5; } else this.hwRamp.visible = false;
    if (s.dirty.size && now - this.lastSync > 0.2) {
      for (const i of s.dirty) this.drawZoneTile(i);
      this.zov.t.needsUpdate = true; s.dirty.clear(); this.lastSync = now;
      let tsum = 0; for (let i = 0; i < N * N; i++) if (s.tree[i] && !s.kind[i]) tsum += i;
      this.syncZones(); this.syncSpecials(); if (tsum !== this.tsum) { this.tsum = tsum; this.syncTrees(); } this.syncIcons();
      if (this.mode) this.drawData();
    }
    if (s.netVer !== this.netVer) { this.netVer = s.netVer; this.syncRoads(); this.syncZones(); this.syncSpecials(); }
    if (this.anim.size) this.animTick();
    for (const g of this.spec.values()) if (g.userData.pips) g.userData.pips.rotation.y += dt * 1.5;
    for (const r of this.rotors) { r.o.rotation.z += dt * r.sp; if (r.cab) r.cab.rotation.z = -r.o.rotation.z; }
    const blink = Math.sin(now * 4) > 0.3; this.beaconMat.color.setScalar(0).r = blink ? 1.4 : 0.15;
    this.lampHeadMat.color.setRGB(1, 0.95, 0.8).multiplyScalar(0.35 + night * 2.2);
    for (const g of this.spec.values()) g.traverse((o) => { if (o.userData.nightGlow) o.material.opacity = night > 0.3 ? 1 : 0; });
    this.zov.m.material.color.setScalar(1 - night * 0.5);
    for (const m of kit.night) m.emissiveIntensity = night * 0.9 + 0.01; this.mats.winR.emissiveIntensity = night * 0.9; this.mats.winO.emissiveIntensity = night * 1.0 + 0.02;
    this.emitters(dt); this.fxTick(dt);
    this.iconT = (this.iconT || 0) + dt; if (this.iconT > 1) { this.iconT = 0; this.syncIcons(); if (this.mode) { this.drawData(); this.whiteOut(true); } }
  }
}

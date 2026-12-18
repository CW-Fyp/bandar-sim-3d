// Enjin simulasi bandar: petak, jalan, zon, utiliti (ikut rangkaian jalan), perkhidmatan,
// nilai tanah, pencemaran, jenayah, kegembiraan, permintaan R/C/I, ekonomi, kebakaran, banjir, cuaca.
import { N, B, E, Z, CAP, ZPOW, ZWAT, COST, BLD, BKEYS, RLV, canUpgrade, upgCost, seasonOf, ITEMS, STORE_BASE, UPG_ITEMS, BI_COST, BI_TIME, BI_RATE, BI_CAP, maxLvl } from './data.js';
const PARK_FREE = ['park', 'bigpark', 'plaza']; // satu-satunya yang boleh dibina tanpa jalan
export const needsRoad = (key) => !PARK_FREE.includes(key);
import { T } from './world.js';

export const K = { EMPTY: 0, ROAD: 1, ZONE: 2, BLD: 3, RUBBLE: 4 };
import { POLICIES, SPECS } from './data.js';
const POLICY_UP = (k) => (POLICIES[k] ? POLICIES[k].up : 0);
export const MONTH_SEC = 10; // saat permainan setiap bulan pada kelajuan x1
const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Sim {
  constructor(map, gen) {
    this.map = map; this.gen = gen;
    const L = N * N;
    this.terr = new Uint8Array(L); this.tree = new Uint8Array(L);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const e = (z + B) * E + x + B; this.terr[z * N + x] = gen.terr[e]; this.tree[z * N + x] = gen.tree[e]; }
    this.kind = new Uint8Array(L); this.zone = new Uint8Array(L); this.lvl = new Uint8Array(L); this.vari = new Uint8Array(L);
    this.rlvl = new Uint8Array(L); this.blvl = new Uint8Array(L); this.policies = {}; this.spec = null; this.sandbox = false; this.bi = false; this.cash = 50; this.keys = 0; this.stoBonus = 0; this.entry = -1; this.ab = new Float32Array(L); this.tx = new Float32Array(L); this.bt = new Float32Array(L); this.xp = 0; this.plv = 1; this.inv = {}; this.queues = {}; this.stoCap = STORE_BASE; this.bld = new Uint8Array(L); this.own = new Int32Array(L).fill(-1); this.bad = new Uint8Array(L);
    this.fire = new Float32Array(L); this.flood = new Float32Array(L); this.rubT = new Float32Array(L);
    this.comp = new Int32Array(L).fill(-1); this.pow = new Uint8Array(L); this.wat = new Uint8Array(L);
    this.lv = new Float32Array(L); this.poll = new Float32Array(L); this.crime = new Float32Array(L); this.traf = new Float32Array(L);
    this.cov = {}; for (const k of ['police', 'fire', 'health', 'edu', 'drain', 'park', 'garb', 'bus', 'sew']) this.cov[k] = new Float32Array(L);
    this.money = map.money; this.t = 0; this.month = 0; this.tax = { r: 9, c: 9, i: 9 };
    this.pop = 0; this.jobsC = 0; this.jobsI = 0; this.jobsS = 0; this.happy = 60; this.demand = { r: 1, c: 0.6, i: 0.8 };
    this.inc = { tax: 0, tour: 0, total: 0 }; this.exp = { road: 0, serv: 0, total: 0 }; this.hist = [];
    this.weather = 'clear'; this.wT = 60; this.storm = false;
    this.stats = { roads: 0, fires: 0, firesOut: 0, floods: 0, lvlUps: 0, taxSum: 0, parks: 0, servs: 0 };
    this.mission = 0; this.ach = {}; this.daily = null; this.won = false;
    this.dirty = new Set(); this.netDirty = true; this.covDirty = true; this.events = []; this.disasters = true;
    this.powSup = 0; this.powUse = 0; this.watSup = 0; this.watUse = 0; this.green = 0;
    this.growAcc = 0; this.r = Math.random; this.makeEntry();
  }
  idx(x, z) { return z * N + x; } in(x, z) { return x >= 0 && z >= 0 && x < N && z < N; }
  emit(type, data) { this.events.push({ type, ...data }); }
  touch(i) { this.dirty.add(i); }
  isWaterE(x, z) { const ex = x + B, ez = z + B; if (ex < 0 || ez < 0 || ex >= E || ez >= E) return false; return this.gen.terr[ez * E + ex] === T.WATER; }
  // Jalan utama dari luar peta: 8 petak jalan T3 dari tepi kiri, tidak boleh dirobohkan
  isMain(i) { return this.entry >= 0 && ((i / N) | 0) === this.entry && i % N < 8; }
  makeEntry() {
    const c = N >> 1; let best = -1, bs = 1e9;
    for (let z = 6; z < N - 6; z++) { let ok = true, pen = 0;
      for (let x = 0; x < 8; x++) { const i = z * N + x, t = this.terr[i]; if (t === T.HILL || this.kind[i] === K.BLD || this.kind[i] === K.ZONE) { ok = false; break; } if (t === T.WATER) pen += 3; }
      if (ok) { const sc = pen * 20 + Math.abs(z - c); if (sc < bs) { bs = sc; best = z; } } }
    this.entry = best; if (best < 0) return;
    for (let x = 0; x < 8; x++) { const i = best * N + x; this.kind[i] = K.ROAD; this.rlvl[i] = 3; this.tree[i] = 0; this.zone[i] = 0; this.lvl[i] = 0; this.touch(i); }
    this.netDirty = true;
  }
  buildable(i) { const t = this.terr[i]; return t === T.LAND || t === T.SAND; }

  // ---------- Tindakan pemain ----------
  spend(c) { if (this.sandbox) return true; if (this.money < c) { this.emit('toast', { msg: 'Duit tidak cukup', bad: true }); return false; } this.money -= c; return true; }
  clearTile(i) { // buang apa sahaja di petak (tanpa kos)
    const k = this.kind[i];
    if (k === K.BLD) { const a = this.own[i], key = BKEYS[this.bld[a] - 1], s = BLD[key].size, ax = a % N, az = (a / N) | 0;
      for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) { const j = (az + dz) * N + ax + dx; this.kind[j] = 0; this.bld[j] = 0; this.own[j] = -1; this.fire[j] = 0; this.blvl[j] = 0; this.touch(j); }
      this.covDirty = true; this.netDirty = true; return; }
    this.kind[i] = 0; this.zone[i] = 0; this.lvl[i] = 0; this.fire[i] = 0; this.rubT[i] = 0; this.bad[i] = 0; this.rlvl[i] = 0;
    if (k === K.ROAD) this.netDirty = true; this.touch(i);
  }
  bulldoze(i) {
    const k = this.kind[i];
    if (this.isMain(i)) { this.emit('toast', { msg: 'Jalan utama tidak boleh dirobohkan', bad: true }); return false; }
    if (k === K.EMPTY && !this.tree[i]) return false;
    if (k === K.EMPTY && this.tree[i]) { if (!this.spend(COST.tree)) return false; this.tree[i] = 0; this.touch(i); return true; }
    if (!this.spend(COST.bulldoze * (k === K.BLD ? 5 : 1))) return false;
    this.clearTile(i); return true;
  }
  road(i, lv = 1) {
    if (this.kind[i] === K.ROAD) { // naik taraf jalan sedia ada
      const cur = this.rlvl[i] || 1; if (lv <= cur) return false; const br = this.terr[i] === T.WATER, tb = br ? COST.bridgeL : COST.roadL;
      if (!this.spend(tb[lv] - tb[cur])) return false; this.rlvl[i] = lv; this.touch(i); this.netDirty = true; this.bump('d_roads', 1); return true; }
    const t = this.terr[i]; if (t === T.HILL) { this.emit('toast', { msg: 'Tidak boleh bina jalan di bukit', bad: true }); return false; }
    if (this.kind[i] === K.BLD) return false;
    const c = (t === T.WATER ? COST.bridgeL[lv] : COST.roadL[lv]) + (this.tree[i] ? COST.tree : 0);
    if (!this.spend(c)) return false;
    if (this.kind[i]) this.clearTile(i);
    this.kind[i] = K.ROAD; this.rlvl[i] = lv; this.tree[i] = 0; this.zone[i] = 0; this.lvl[i] = 0; this.netDirty = true; this.touch(i);
    this.stats.roads++; this.bump('d_roads', 1); return true;
  }
  setZone(i, z) {
    if (!this.buildable(i)) return false;
    const k = this.kind[i];
    if (z === 0) { if (k === K.ZONE) { this.clearTile(i); return true; } return false; }
    if (k === K.ROAD || k === K.BLD) return false;
    if (k === K.ZONE && this.zone[i] === z) return false;
    if (!this.spend(COST.zone + (this.tree[i] ? COST.tree : 0))) return false;
    if (k) this.clearTile(i);
    this.kind[i] = K.ZONE; this.zone[i] = z; this.lvl[i] = 0; this.tree[i] = 0; this.vari[i] = (this.r() * 255) | 0; this.touch(i);
    this.bump('d_zones', 1); return true;
  }
  canPlace(key, x, z) {
    const s = BLD[key].size; let nearWater = false;
    for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) {
      if (!this.in(x + dx, z + dz)) return 'Di luar kawasan';
      const i = this.idx(x + dx, z + dz); if (!this.buildable(i)) return 'Tanah tidak sesuai';
      if (this.kind[i] === K.ROAD || this.kind[i] === K.BLD) return 'Kawasan sudah digunakan';
      if (this.kind[i] === K.ZONE && this.lvl[i] > 0) return 'Ada bangunan — roboh dahulu';
    }
    if (needsRoad(key) && !this.adjRoad(x, z, s)) return 'Mesti bersebelahan jalan (taman sahaja boleh tanpa jalan)';
    if (BLD[key].water) { for (let dz = -1; dz <= s; dz++) for (let dx = -1; dx <= s; dx++) if (this.isWaterE(x + dx, z + dz)) nearWater = true; if (!nearWater) return 'Mesti bersebelahan air'; }
    if (BLD[key].mark && this.countB(key) > 0) return 'Mercu tanda ini sudah dibina';
    if (BLD[key].unlock > this.prog && !this.unlockAll) return this.bi ? `Dibuka pada Level ${this.lvFor(BLD[key].unlock)}` : `Dibuka pada ${BLD[key].unlock.toLocaleString()} penduduk`;
    return null;
  }
  adjRoad(x, z, s) { for (let d = 0; d < s; d++) for (const [a, b] of [[x + d, z - 1], [x + d, z + s], [x - 1, z + d], [x + s, z + d]]) if (this.in(a, b) && this.kind[this.idx(a, b)] === K.ROAD) return true; return false; }
  upgradeInfo(i) { const a = this.kind[i] === K.BLD ? this.own[i] : -1; if (a < 0) return null; const key = BKEYS[this.bld[a] - 1], b = BLD[key]; if (!canUpgrade(b)) return null; const lv = this.blvl[a] || 1; return { a, key, lv, max: lv >= 3, cost: lv >= 3 ? 0 : upgCost(b, lv), use: lv >= 3 ? null : this.upgItems(lv) }; }
  // bahan untuk naik taraf: jika stor ada, kos wang separuh & bahan digunakan
  upgItems(lv) { const need = UPG_ITEMS[lv + 1]; if (!need) return null; for (const k in need) if ((this.inv[k] || 0) < need[k]) return null; return need; }
  upgradeBld(i) { const u = this.upgradeInfo(i); if (!u || u.max) return false; const use = this.upgItems(u.lv), cost = use ? Math.round(u.cost / 2) : u.cost; if (!this.spend(cost)) return false; if (use) for (const k in use) this.inv[k] -= use[k]; this.blvl[u.a] = u.lv + 1; this.covDirty = true; this.utilDirty = true; this.touch(u.a); this.emit('placed', { key: u.key }); return true; }
  // ---------- Rantaian pengeluaran ----------
  prodKind(a) { if (this.kind[a] !== K.BLD || this.own[a] !== a) return null; const b = BLD[BKEYS[this.bld[a] - 1]]; return b && b.prod ? b : null; }
  stored() { let n = 0; for (const k in this.inv) n += this.inv[k]; return n; }
  startRecipe(a, id) { const b = this.prodKind(a), it = ITEMS[id]; if (!b || !it || it.make !== b.prod) return 'Bangunan ini tak boleh buat itu';
    const q = this.queues[a] || (this.queues[a] = []); if (q.length >= b.slots) return 'Slot penuh';
    for (const k in (it.req || {})) if ((this.inv[k] || 0) < it.req[k]) return 'Kurang ' + ITEMS[k].n;
    for (const k in (it.req || {})) this.inv[k] -= it.req[k]; q.push({ id, rem: it.time, total: it.time, done: false }); return null; }
  readyCount(a) { const q = this.queues[a]; return q ? q.filter((e) => e.done).length : 0; }
  collect(a) { const q = this.queues[a]; if (!q) return 0; let n = 0; const keep = []; for (const e of q) { if (e.done && this.stored() < this.stoCap) { this.inv[e.id] = (this.inv[e.id] || 0) + 1; n++; } else keep.push(e); } this.queues[a] = keep; return n; }
  collectAll() { let n = 0; for (const a in this.queues) n += this.collect(+a); return n; }
  sell(id, qty) { const have = this.inv[id] || 0, n = Math.min(qty === 'all' ? have : qty, have); if (n <= 0) return 0; this.inv[id] = have - n; const v = n * ITEMS[id].price; this.money += v; return v; }
  prodStep(dt) { for (const k in this.queues) { const a = +k, b = this.prodKind(a), q = this.queues[a]; if (!b) { delete this.queues[a]; continue; }
      const on = b.prod === 'factory' || (this.pow[a] && this.wat[a]); if (!on) continue; const sp = this.policies.ind ? 1.3 : 1;
      for (const e of q) { if (e.done) continue; e.rem -= dt * sp; if (e.rem <= 0) { e.rem = 0; e.done = true; this.emit('prodDone', { id: e.id }); } } } }
  setPolicy(k, on) { if (on) this.policies[k] = 1; else delete this.policies[k]; }
  setSpec(k) { if (k === null || k === '') { this.spec = null; this.covDirty = true; return true; } if (this.spec === k || !SPECS[k]) return false; if (!this.spend(SPECS[k].cost)) return false; this.spec = k; this.covDirty = true; return true; } // boleh tukar bila-bila masa (bayar kos pengkhususan baru)
  place(key, x, z) {
    const err = this.canPlace(key, x, z); if (err) { this.emit('toast', { msg: err, bad: true }); return false; }
    if (!this.spend(BLD[key].cost)) return false;
    const s = BLD[key].size, a = this.idx(x, z), bi = BKEYS.indexOf(key) + 1;
    for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) { const i = this.idx(x + dx, z + dz); if (this.kind[i]) this.clearTile(i);
      this.kind[i] = K.BLD; this.bld[i] = bi; this.own[i] = a; this.blvl[i] = 1; this.tree[i] = 0; this.zone[i] = 0; this.lvl[i] = 0; this.touch(i); }
    this.netDirty = true; this.covDirty = true;
    if (BLD[key].cat === 'rec') this.bump('d_parks', 1); if (BLD[key].cat === 'serv') this.bump('d_serv', 1);
    if (this.bi) this.addXp(15); this.emit('placed', { key }); return true;
  }
  countB(key) { const bi = BKEYS.indexOf(key) + 1; let n = 0; for (let i = 0; i < N * N; i++) if (this.kind[i] === K.BLD && this.own[i] === i && this.bld[i] === bi) n++; return n; }
  extinguish(i) { if (this.fire[i] <= 0) return false; if (!this.spend(300)) return false; this.putOut(i); return true; }
  putOut(i) { this.fire[i] = 0; this.stats.firesOut++; this.bump('d_fire', 1); this.touch(i); this.emit('fireOut', { i }); }

  // ---------- Rangkaian jalan & utiliti ----------
  roadNeighbors(a) { // senarai komponen jalan yang bersentuhan dengan bangunan/zon di petak a
    const out = []; let s = 1, ax = a % N, az = (a / N) | 0;
    if (this.kind[a] === K.BLD) { s = BLD[BKEYS[this.bld[a] - 1]].size; }
    for (let d = 0; d < s; d++) for (const [x, z] of [[ax + d, az - 1], [ax + d, az + s], [ax - 1, az + d], [ax + s, az + d]]) {
      if (!this.in(x, z)) continue; const j = this.idx(x, z); if (this.kind[j] === K.ROAD && !out.includes(this.comp[j])) out.push(this.comp[j]);
    }
    return out;
  }
  rebuildNet() {
    const L = N * N; this.comp.fill(-1); let c = 0;
    for (let i = 0; i < L; i++) if (this.kind[i] === K.ROAD && this.comp[i] < 0) {
      const q = [i]; this.comp[i] = c;
      for (let h = 0; h < q.length; h++) { const j = q[h], x = j % N, z = (j / N) | 0; for (const [dx, dz] of NB4) { const nx = x + dx, nz = z + dz; if (!this.in(nx, nz)) continue; const k = this.idx(nx, nz); if (this.kind[k] === K.ROAD && this.comp[k] < 0) { this.comp[k] = c; q.push(k); } } }
      c++;
    }
    this.ncomp = c; this.netDirty = false; this.utilDirty = true; this.netVer = (this.netVer || 0) + 1;
  }
  windBonus(a) { const x = a % N, z = (a / N) | 0; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { if (this.isWaterE(x + dx, z + dz)) return 1.4; const j = this.in(x + dx, z + dz) ? this.idx(x + dx, z + dz) : -1; if (j >= 0 && this.terr[j] === T.HILL) return 1.3; } return 1; }
  updateUtil() {
    const L = N * N, nc = this.ncomp || 0;
    const ps = new Float32Array(nc), pd = new Float32Array(nc), ws = new Float32Array(nc), wd = new Float32Array(nc);
    const conn = new Int32Array(L).fill(-1); let green = 0, totP = 0;
    for (let i = 0; i < L; i++) {
      const k = this.kind[i]; if (k !== K.ZONE && !(k === K.BLD && this.own[i] === i)) continue;
      if (this.flood[i] > 0) continue;
      const cs = this.roadNeighbors(i);
      if (!cs.length) continue; const c = cs[0]; conn[i] = c;
      if (k === K.ZONE) { const l = this.lvl[i], z = this.zone[i]; pd[c] += ZPOW[z][l] || 0.3; wd[c] += ZWAT[z][l] || 0.3; }
      else { const b = BLD[BKEYS[this.bld[i] - 1]];
        const bl = 1 + 0.5 * ((this.blvl[i] || 1) - 1); let pw = (b.pw || 0) * bl; if (BKEYS[this.bld[i] - 1] === 'wind') pw *= this.windBonus(i);
        if (pw) { for (const cc of cs) ps[cc] += pw / cs.length; totP += pw; if (BKEYS[this.bld[i] - 1] !== 'coal') green += pw; }
        if (b.wt) for (const cc of cs) ws[cc] += b.wt * bl / cs.length;
        if (!b.pw && !b.wt) { pd[c] += 3; wd[c] += 2; } }
    }
    this.pow.fill(0); this.wat.fill(0);
    let PS = 0, PD = 0, WS = 0, WD = 0;
    for (let c = 0; c < nc; c++) { PS += ps[c]; PD += pd[c]; WS += ws[c]; WD += wd[c]; }
    for (let i = 0; i < L; i++) {
      const c = conn[i]; if (c < 0) continue;
      const h = ((i * 2654435761) >>> 0) / 4294967296;
      const rp = pd[c] > 0 ? ps[c] / pd[c] : 1, rw = wd[c] > 0 ? ws[c] / wd[c] : 1;
      const b = this.kind[i] === K.BLD ? BLD[BKEYS[this.bld[i] - 1]] : null;
      const p = (b && b.pw) || h < rp ? 1 : 0, w = (b && b.wt) || h < rw ? 1 : 0;
      if (this.kind[i] === K.BLD) { const s = b.size; for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) { const j = i + dz * N + dx; this.pow[j] = p; this.wat[j] = w; } }
      else { this.pow[i] = p; this.wat[i] = w; }
    }
    this.powSup = PS; this.powUse = PD; this.watSup = WS; this.watUse = WD; this.green = totP > 0 ? green / totP : 0; this.connT = conn;
  }

  // ---------- Liputan perkhidmatan ----------
  updateCoverage() {
    const L = N * N; for (const k in this.cov) this.cov[k].fill(0);
    const map = { police: 'police', fire: 'fire', dump: 'garb', recycle: 'garb', sewage: 'sew', busstop: 'bus', clinic: 'health', hosp: 'health', school: 'edu', univ: 'edu', drain: 'drain', park: 'park', bigpark: 'park', plaza: 'park', clock: 'park', stadium: 'park', tvt: 'park', ferris: 'park' };
    for (let a = 0; a < L; a++) {
      if (this.kind[a] !== K.BLD || this.own[a] !== a) continue;
      const key = BKEYS[this.bld[a] - 1], b = BLD[key], cat = map[key]; if (!cat || !b.r) continue;
      const bl = (this.blvl[a] || 1) - 1, s = b.size, cx = (a % N) + s / 2, cz = ((a / N) | 0) + s / 2, r = b.r * (1 + 0.3 * bl), g = this.cov[cat];
      const str = (key === 'univ' ? 1.3 : key === 'clinic' ? 0.8 : key === 'busstop' ? 0.3 : b.mark ? 0.7 : 1) * (1 + 0.12 * bl);
      for (let z = Math.max(0, Math.floor(cz - r)); z < Math.min(N, Math.ceil(cz + r)); z++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(N, Math.ceil(cx + r)); x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz); if (d > r) continue; const v = str * (1 - (d / r) * 0.6); const j = z * N + x; g[j] = Math.min(1.3, Math.max(g[j], v) + v * 0.15);
      }
    }
    const P = this.policies, sp = this.spec, em = (P.edu ? 1.25 : 1) * (sp === 'edu' ? 1.2 : 1); if (em !== 1) { const e = this.cov.edu; for (let i = 0; i < L; i++) e[i] *= em; }
    let cap = this.bi ? 30 : STORE_BASE; for (let a = 0; a < L; a++) if (this.kind[a] === K.BLD && this.own[a] === a) { const b = BLD[BKEYS[this.bld[a] - 1]]; if (b && b.store) cap += b.store; } this.stoCap = cap + this.stoBonus;
    this.covDirty = false;
  }
  // kabur ringkas 3x3
  blur(src, it = 2) { let a = src, b = new Float32Array(N * N); for (let k = 0; k < it; k++) { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0, w = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, nz = z + dz; if (!this.in(nx, nz)) continue; s += a[nz * N + nx]; w++; } b[z * N + x] = s / w; } [a, b] = [b, a]; } return a; }

  // ---------- Kemas kini bulanan ----------
  monthly() { this.analyze(); this.economy(); }
  sewPen(i) { const need = clamp((this.pop - 700) / 3000, 0, 1); return need * (1 - Math.min(this.cov.sew[i], 1)) * 0.16; }
  garbPen(i) { const need = clamp((this.pop - 500) / 2500, 0, 1); return need * (1 - Math.min(this.cov.garb[i], 1)) * (this.policies.recycle ? 0.1 : 0.2); }
  analyze() {
    const L = N * N;
    // pencemaran
    const em = new Float32Array(L);
    for (let i = 0; i < L; i++) {
      if (this.kind[i] === K.ZONE && this.zone[i] === Z.I && this.lvl[i]) em[i] = [0, 1.6, 2.4, 1.2][this.lvl[i]];
      if (this.kind[i] === K.BLD && BKEYS[this.bld[i] - 1] === 'coal') em[i] = 6; if (this.kind[i] === K.BLD && this.own[i] === i && BKEYS[this.bld[i] - 1] === 'factory') em[i] = 2.5;
      if (this.kind[i] === K.ROAD) em[i] = this.traf[i] * 0.8;
    }
    const pl = this.blur(this.blur(em, 3), 2); for (let i = 0; i < L; i++) this.poll[i] = clamp((pl[i] * 1.4 - this.cov.park[i] * 0.15) * (this.policies.green ? 0.75 : 1) * (this.policies.ind ? 1.1 : 1), 0, 1);
    // ketumpatan untuk jenayah
    const den = new Float32Array(L); for (let i = 0; i < L; i++) if (this.kind[i] === K.ZONE && this.lvl[i]) den[i] = this.lvl[i] / 3;
    const dn = this.blur(den, 2), popF = clamp(this.pop / 3000, 0.15, 1);
    // nilai tanah
    const wn = new Float32Array(L); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let w = 0; for (let d = 1; d <= 4 && !w; d++) for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (this.isWaterE(x + dx, z + dz)) { w = 1 - (d - 1) * 0.25; break; } wn[z * N + x] = w; }
    for (let i = 0; i < L; i++) {
      this.crime[i] = clamp((dn[i] * 1.3 * popF - this.cov.police[i] * 0.9) * (this.policies.safe ? 0.8 : 1), 0, 1);
      const sv = (Math.min(this.cov.police[i], 1) + Math.min(this.cov.fire[i], 1) + Math.min(this.cov.health[i], 1) + Math.min(this.cov.edu[i], 1)) / 4;
      this.lv[i] = clamp(0.28 + 0.14 * wn[i] + 0.3 * Math.min(this.cov.park[i], 1) + 0.28 * sv - 0.55 * this.poll[i] - 0.3 * this.crime[i] - 0.12 * this.traf[i] * (this.policies.nocar ? 0.7 : 1) - this.garbPen(i) - this.sewPen(i) + (this.spec === 'edu' ? 0.05 : 0) + (this.terr[i] === T.SAND ? 0.06 : 0), 0, 1);
    }
    // kegembiraan
    let nR = 0, svc = 0, pol = 0, cri = 0, noU = 0, tr = 0;
    for (let i = 0; i < L; i++) if (this.kind[i] === K.ZONE && this.zone[i] === Z.R && this.lvl[i]) {
      nR++; svc += (Math.min(this.cov.police[i], 1) + Math.min(this.cov.fire[i], 1) + Math.min(this.cov.health[i], 1) + Math.min(this.cov.edu[i], 1)) / 4 * 0.8 + Math.min(this.cov.park[i], 1) * 0.2;
      pol += this.poll[i]; cri += this.crime[i]; if (!this.pow[i] || !this.wat[i] || this.flood[i] > 0) noU++; tr += this.traf[i] || 0;
    }
    const at = (this.tax.r + this.tax.c + this.tax.i) / 3, need = clamp(this.pop / 1500, 0, 1);
    const workers = this.pop * 0.55, jobs = this.jobsC + this.jobsI + this.jobsS;
    if (nR) {
      const fT = clamp(1 - (this.tax.r - 5) / 13, 0, 1), fS = 1 - need * (1 - svc / nR), fP = 1 - pol / nR, fC = 1 - cri / nR, fE = workers > 0 ? clamp(jobs / workers, 0, 1) : 1, fU = 1 - noU / nR, fR = 1 - clamp(tr / nR * (this.policies.nocar ? 0.7 : 1) * (1 - 0.4 * (this.busAvg || 0)), 0, 1);
      let h = 100 * (0.15 * fT + 0.2 * fS + 0.14 * fP + 0.12 * fC + 0.15 * fE + 0.16 * fU + 0.08 * fR);
      for (const k of ['clock', 'stadium', 'tvt', 'ferris']) if (this.countB(k)) h += 3;
      let gp = 0; for (let i = 0; i < L; i++) if (this.kind[i] === K.ZONE && this.zone[i] === Z.R && this.lvl[i]) gp += this.garbPen(i) + this.sewPen(i); gp /= nR; h -= gp * 45;
      this.hGarb = gp; if (this.policies.recycle) h += 1; if (this.policies.night) h -= 1; if (this.spec === 'tour') h += 2; let bs = 0; for (let i = 0; i < L; i++) if (this.kind[i] === K.ZONE && this.zone[i] === Z.R && this.lvl[i]) bs += Math.min(this.cov.bus[i], 1); this.busAvg = bs / nR; h += this.busAvg * 4;
      this.happy = clamp(this.happy * 0.5 + clamp(h, 0, 100) * 0.5, 0, 100);
      this.hf = { fT, fS, fP, fC, fE, fU, fR };
    }
    // permintaan
    const hb = (this.happy - 55) / 180;
    this.demand.r = clamp((jobs * 1.1 + 45 - workers) / (workers * 0.25 + 45), -1, 1) - (this.tax.r - 9) * 0.07 + hb;
    this.demand.c = clamp((this.pop * 0.26 + 15 - this.jobsC) / (this.pop * 0.1 + 20), -1, 1) - (this.tax.c - 9) * 0.07;
    this.demand.i = clamp((this.pop * 0.32 + 30 - this.jobsI) / (this.pop * 0.1 + 30), -1, 1) - (this.tax.i - 9) * 0.07 + (this.policies.ind ? 0.15 : 0) + (this.spec === 'ind' ? 0.1 : 0);
    for (const k of ['r', 'c', 'i']) this.demand[k] = clamp(this.demand[k], -1, 1);
  }
  economy() {
    const L = N * N;
    // ekonomi
    let roads = 0, bridges = 0, serv = 0, tour = 0;
    for (let i = 0; i < L; i++) { if (this.kind[i] === K.ROAD) { roads += RLV[this.rlvl[i] || 1].up / 0.6; if (this.terr[i] === T.WATER) bridges++; }
      if (this.kind[i] === K.BLD && this.own[i] === i) { const b = BLD[BKEYS[this.bld[i] - 1]]; serv += b.up * (1 + 0.4 * ((this.blvl[i] || 1) - 1)); if (b.mark) tour += 300 + this.pop * 0.02; } }
    for (const k in this.policies) serv += POLICY_UP(k);
    const sp = this.spec; tour *= (this.policies.tour ? 1.5 : 1) * (sp === 'tour' ? 1.6 : 1);
    const tax = this.bi ? 0 : Math.round(this.pop * this.tax.r * 0.16 + this.jobsC * this.tax.c * 0.2 * (this.policies.night ? 1.1 : 1) * (sp === 'tech' ? 1.3 : 1) + this.jobsI * this.tax.i * 0.18 * (sp === 'ind' ? 1.25 : 1));
    const eR = Math.round(roads * 0.6 + bridges * 2.5);
    this.season = seasonOf(this.month);
    this.inc = { tax, tour: Math.round(tour), total: tax + Math.round(tour) }; this.exp = { road: eR, serv, total: eR + serv };
    if (!this.sandbox) this.money += this.inc.total - this.exp.total; else this.money = 999999999; this.stats.taxSum += tax; this.bump('d_tax', tax);
    this.hist.push({ p: this.pop, m: Math.round(this.money), h: Math.round(this.happy) }); if (this.hist.length > 36) this.hist.shift();
    // kebakaran rawak
    if (this.disasters) for (let n = 0; n < 6; n++) {
      const i = (this.r() * L) | 0; if (!this.lvl[i] && this.kind[i] !== K.BLD) continue; if (this.fire[i] > 0) continue;
      const p = 0.035 * (this.lvl[i] || 1) * (1 - Math.min(this.cov.fire[i], 1) * 0.85) * (this.weather === 'rain' || this.storm ? 0.3 : 1) * (this.season === 'kemarau' ? 1.5 : 1) * (this.kind[i] === K.ZONE && this.zone[i] === Z.I ? 1.8 : 1);
      if (this.pop > 150 && this.r() < p) this.ignite(i);
    }
    if (this.money < 0) this.emit('toast', { msg: 'Kas negatif! Naikkan cukai atau kurangkan perbelanjaan.', bad: true });
    this.month++;
  }
  ignite(i) { if (this.kind[i] === K.BLD) i = this.own[i]; if (this.fire[i] > 0) return; this.fire[i] = 1; this.stats.fires++; this.touch(i); this.emit('fire', { i }); }
  recount() {
    let p = 0, c = 0, ind = 0, s = 0, n3 = 0; const L = N * N;
    for (let i = 0; i < L; i++) {
      if (this.kind[i] === K.ZONE && this.lvl[i] && this.fire[i] <= 0) { const z = this.zone[i], l = this.lvl[i]; const ok = this.pow[i] && this.wat[i] ? 1 : 0.4;
        if (z === 1) p += CAP[1][l] * ok; else if (z === 2) c += CAP[2][l] * ok; else ind += CAP[3][l] * ok; if (l === 3) n3++; }
      if (this.kind[i] === K.BLD && this.own[i] === i) s += BLD[BKEYS[this.bld[i] - 1]].jobs || 0;
    }
    this.pop = Math.round(p); this.jobsC = Math.round(c); this.jobsI = Math.round(ind); this.jobsS = s; this.n3 = n3;
  }
  // ---------- Pertumbuhan ----------
  grow(n) {
    if (this.bi) return;
    const L = N * N;
    for (let k = 0; k < n; k++) {
      const i = (this.r() * L) | 0; if (this.kind[i] !== K.ZONE || this.fire[i] > 0) continue;
      const z = this.zone[i], l = this.lvl[i], dm = z === 1 ? this.demand.r : z === 2 ? this.demand.c : this.demand.i;
      const conn = this.connT && this.connT[i] >= 0, ok = conn && this.pow[i] && this.wat[i] && this.flood[i] <= 0;
      if (l === 0) { if (ok && dm > 0.02 && this.r() < 0.35 * dm + 0.05) { this.lvl[i] = 1; this.vari[i] = (this.r() * 255) | 0; this.touch(i); this.emit('grow', { i }); this.utilDirty = true; } continue; }
      if (!ok) { if (++this.bad[i] > 30) { this.bad[i] = 0; this.lvl[i]--; this.touch(i); this.utilDirty = true; } continue; }
      this.bad[i] = 0;
      const lv = this.lv[i], edu = Math.min(this.cov.edu[i], 1);
      let tg = 1;
      if (z === 3) tg = 1 + (this.pop > 600 && lv > 0.15 ? 1 : 0) + (edu > 0.55 && this.pop > 4000 ? 1 : 0);
      else tg = 1 + (lv > 0.42 && this.pop > 250 ? 1 : 0) + (lv > 0.62 && edu > 0.35 && this.pop > 2500 ? 1 : 0);
      if (z === 1 && this.happy < 28 && this.r() < 0.08) { this.lvl[i]--; this.touch(i); continue; }
      if (l < tg && dm > 0 && this.r() < 0.12) { this.lvl[i]++; this.vari[i] = (this.r() * 255) | 0; this.touch(i); this.stats.lvlUps++; this.bump('d_lvl', 1); this.emit('grow', { i }); this.utilDirty = true; }
      else if (l > tg + 0 && this.r() < 0.02) { this.lvl[i]--; this.touch(i); }
    }
  }
  // ---------- Kebakaran & banjir & cuaca (setiap detik permainan) ----------
  hazards(dt) {
    const L = N * N;
    for (let i = 0; i < L; i++) {
      if (this.fire[i] > 0) {
        this.fire[i] += dt;
        const fc = Math.min(this.cov.fire[i], 1);
        if (fc > 0.1 && this.fire[i] > 7 / fc) { this.putOut(i); continue; }
        if (this.storm || this.weather === 'rain') this.fire[i] += dt * 0.2;
        if (this.r() < dt * 0.025) { const x = i % N, z = (i / N) | 0, [dx, dz] = NB4[(this.r() * 4) | 0]; if (this.in(x + dx, z + dz)) { const j = this.idx(x + dx, z + dz); if ((this.kind[j] === K.ZONE && this.lvl[j]) || this.kind[j] === K.BLD) this.ignite(j); } }
        if (this.fire[i] > 32) { // terbakar habis
          this.fire[i] = 0; this.emit('burnt', { i });
          if (this.kind[i] === K.BLD) this.clearTile(i);
          this.kind[i] = K.RUBBLE; this.lvl[i] = 0; this.rubT[i] = 25; this.touch(i); this.utilDirty = true;
        }
      }
      if (this.kind[i] === K.RUBBLE) { this.rubT[i] -= dt; if (this.rubT[i] <= 0) { const z = this.zone[i]; this.kind[i] = z ? K.ZONE : K.EMPTY; this.touch(i); } }
      if (this.flood[i] > 0) { this.flood[i] -= dt; if (this.flood[i] <= 0) { this.flood[i] = 0; if (this.lvl[i] > 1 && this.r() < 0.3) this.lvl[i]--; this.touch(i); this.utilDirty = true; } }
    }
    // cuaca
    this.wT -= dt;
    if (this.wT <= 0) {
      const prev = this.weather; const r = this.r();
      const ss = seasonOf(this.month), mon = ss === 'tengkujuh';
      if (prev === 'clear') { this.weather = r < 0.55 ? 'cloudy' : 'clear'; this.wT = 30 + this.r() * 40; }
      else if (prev === 'cloudy') { this.weather = r < (mon ? 0.7 : ss === 'kemarau' ? 0.15 : 0.45) ? 'rain' : r < (mon ? 0.85 : 0.6) && (mon || this.month > 6) ? 'storm' : 'clear'; this.wT = 25 + this.r() * 30; }
      else { this.weather = 'cloudy'; this.wT = 20 + this.r() * 20; }
      const st = this.weather === 'storm'; if (st && !this.storm) this.startStorm(); this.storm = st;
      if (prev === 'storm' && !st && this.pop >= 2000 && !this.floodedThisStorm) this.emit('ach', { id: 'survivor' });
    }
  }
  startStorm() {
    this.floodedThisStorm = 0; this.emit('toast', { msg: 'Ribut melanda! Kawasan rendah tepi air mungkin banjir.', bad: true });
    if (!this.disasters) return;
    const L = N * N;
    for (let i = 0; i < L; i++) {
      if (this.kind[i] === K.ROAD || this.terr[i] === T.WATER || this.terr[i] === T.HILL) continue;
      if (this.kind[i] === K.BLD) { const c = BLD[BKEYS[this.bld[i] - 1]]; if (c.cat === 'util' || c === BLD.drain) continue; }
      const x = i % N, z = (i / N) | 0; let near = 9;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (this.isWaterE(x + dx, z + dz)) near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dz)));
      if (near > 2) continue;
      const p = (near === 1 ? 0.55 : 0.25) * (1 - Math.min(this.cov.drain[i], 1));
      if (this.r() < p) { this.flood[i] = 25 + this.r() * 15; this.touch(i); if (this.lvl[i] || this.kind[i] === K.BLD) this.floodedThisStorm++; }
    }
    if (this.floodedThisStorm) { this.stats.floods++; this.emit('flood', { n: this.floodedThisStorm }); }
    this.utilDirty = true;
  }
  bump(k, v) { if (this.daily && this.daily.p[k] !== undefined) this.daily.p[k] += v; }

  // ---------- Langkah utama ----------
  step(dt) { // dt = saat permainan (sudah didarab kelajuan)
    if (this.netDirty) this.rebuildNet();
    if (this.covDirty) this.updateCoverage();
    if (this.utilDirty || this.netDirty) { this.updateUtil(); this.utilDirty = false; }
    this.growAcc += dt; while (this.growAcc > 0.25) { this.growAcc -= 0.25; this.grow(40); }
    this.hazards(dt); this.prodStep(dt); if (this.bi) this.biStep(dt);
    this.t += dt; if (this.t >= MONTH_SEC) { this.t -= MONTH_SEC; this.updateUtil(); this.recount(); this.monthly(); }
    this.recAcc = (this.recAcc || 0) + dt; if (this.recAcc > 1) { this.recAcc = 0; this.recount(); }
  }

  // ---------- Mod Pembina (gaya mobile): bina satu-satu, tap kutip cukai, XP & level ----------
  get prog() { return this.bi ? this.plv * 450 - 400 : this.pop; }
  lvFor(u) { return Math.max(1, Math.ceil((u + 400) / 450)); }
  xpNeed() { return 80 + 70 * this.plv; }
  // SimCash: siap segera (1 per 20 s baki) / beli bahan naik taraf yang kurang (1 per item). Kunci Emas: +10 stor kekal (maks 3).
  rushCost(sec) { return Math.max(1, Math.ceil(sec / 20)); }
  rushQueue(a, idx) { const e = (this.queues[a] || [])[idx]; if (!e || e.done) return 'Tiada yang perlu disegerakan'; const c = this.rushCost(e.rem); if (this.cash < c) return 'SimCash tak cukup (' + c + ')'; this.cash -= c; e.rem = 0; e.done = true; return null; }
  rushBuild(i) { if (!(this.bt[i] > 0)) return 'Tiada pembinaan'; const c = this.rushCost(this.bt[i]); if (this.cash < c) return 'SimCash tak cukup (' + c + ')'; this.cash -= c; this.bt[i] = 0.001; return null; }
  buyItemsCost(i) { const l = this.lvl[i], need = UPG_ITEMS[l + 1] || {}; let c = 0; for (const k in need) c += Math.max(0, need[k] - (this.inv[k] || 0)); return c; }
  buyItems(i) { const c = this.buyItemsCost(i); if (!c) return 'Bahan sudah cukup'; if (this.cash < c) return 'SimCash tak cukup (' + c + ')'; const need = UPG_ITEMS[this.lvl[i] + 1]; this.cash -= c; for (const k in need) this.inv[k] = Math.max(this.inv[k] || 0, need[k]); return null; }
  keyStorage() { if (this.keys < 1) return 'Tiada Kunci Emas'; if (this.stoBonus >= 30) return 'Stor sudah maksimum'; this.keys--; this.stoBonus += 10; this.covDirty = true; return null; }
  addXp(n) { this.xp += n; while (this.xp >= this.xpNeed()) { this.xp -= this.xpNeed(); this.plv++; if (!this.sandbox) this.money += 500 * this.plv; this.keys++; this.cash += 5; this.emit('levelup', { lv: this.plv }); } }
  biRate(i) { const z = this.zone[i], l = this.lvl[i]; return (BI_RATE[l] || 0) * (z === 2 ? 1.25 : z === 3 ? 1.1 : 1); }
  biReady(i) { return this.tx[i] >= Math.max(20, this.biRate(i) * BI_CAP * 0.4); }
  // Terbiar (Fasa 3): sebab kekurangan; bangunan jadi terbiar selepas AB_T saat berterusan
  abandonReason(i) {
    if (this.kind[i] !== K.ZONE || !this.lvl[i]) return null;
    if (!(this.connT && this.connT[i] >= 0)) return 'Tiada jalan'; if (!this.pow[i]) return 'Tiada letrik'; if (!this.wat[i]) return 'Tiada air';
    if (this.lvl[i] >= 3 && this.cov.fire[i] < 0.05) return 'Tiada keselamatan kebakaran'; if (this.lvl[i] >= 3 && this.cov.sew[i] < 0.05) return 'Tiada kumbahan'; if (this.lvl[i] >= 3 && this.zone[i] === 1 && this.cov.police[i] < 0.05) return 'Tiada polis';
    return null;
  }
  isAband(i) { return this.bi && this.ab[i] >= 40; }
  upgReady(i) { const l = this.lvl[i]; if (!this.bi || this.kind[i] !== K.ZONE || !l || l >= maxLvl(this.zone[i], this.bi) || this.bt[i] > 0 || !this.biOk(i)) return false; const need = UPG_ITEMS[l + 1]; for (const k in need) if ((this.inv[k] || 0) < need[k]) return false; return true; }
  happyBreakdown() {
    let n = 0, pw = 0, wt = 0, sw = 0, po = 0, fi = 0, pk = 0, cr = 0;
    for (let i = 0; i < N * N; i++) { if (this.kind[i] !== K.ZONE || !this.lvl[i]) continue; n++; pw += this.pow[i] ? 1 : 0; wt += this.wat[i] ? 1 : 0; sw += Math.min(1, this.cov.sew[i] * 2); po += Math.min(1, this.cov.police[i] * 2); fi += Math.min(1, this.cov.fire[i] * 2); pk += Math.min(1, this.cov.park[i] * 2); cr += 1 - Math.min(1, this.poll[i] * 1.5); }
    const r = (v) => (n ? v / n : 1);
    return [['⚡ Letrik', r(pw)], ['💧 Air', r(wt)], ['🚽 Kumbahan', r(sw)], ['🚓 Polis', r(po)], ['🚒 Bomba', r(fi)], ['🌳 Taman', r(pk)], ['🏭 Udara bersih', r(cr)]];
  }
  biOk(i) { return this.connT && this.connT[i] >= 0 && this.pow[i] && this.wat[i] && this.flood[i] <= 0 && this.fire[i] <= 0; }
  biBuild(i) {
    if (!this.bi || this.kind[i] !== K.ZONE || this.lvl[i] || this.bt[i] > 0) return 'Tidak boleh dibina di sini';
    if (!this.biOk(i)) return 'Perlu jalan, letrik & air';
    const c = BI_COST[this.zone[i]]; if (!this.spend(c)) return 'Duit tidak cukup';
    this.bt[i] = BI_TIME[this.zone[i]]; this.touch(i); this.emit('placed', { key: 'zone' }); return null;
  }
  biUpgrade(i) {
    const l = this.lvl[i]; if (!this.bi || this.kind[i] !== K.ZONE || !l || l >= maxLvl(this.zone[i], this.bi) || this.bt[i] > 0) return 'Tidak boleh dinaik taraf';
    if (!this.biOk(i)) return 'Perlu jalan, letrik & air';
    const need = UPG_ITEMS[l + 1]; for (const k in need) if ((this.inv[k] || 0) < need[k]) return `Perlu ${need[k]} ${ITEMS[k].n.toLowerCase()} (ada ${this.inv[k] || 0})`;
    const c = Math.round(BI_COST[this.zone[i]] * 1.5 * l); if (!this.spend(c)) return 'Duit tidak cukup';
    for (const k in need) this.inv[k] -= need[k]; this.bt[i] = BI_TIME[this.zone[i]] * 1.5 * l; this.touch(i); return null;
  }
  biCollect(i) { const v = Math.floor(this.tx[i]); if (v < 1) return 0; this.tx[i] = 0; if (!this.sandbox) this.money += v; this.addXp(1); this.stats.taxSum += v; this.bump('d_tax', v); this.emit('coin', { i, v }); return v; }
  biCollectAll() { let t = 0, n = 0; for (let i = 0; i < N * N; i++) if (this.kind[i] === K.ZONE && this.tx[i] >= 1) { t += this.biCollect(i); n++; } return { t, n }; }
  biStep(dt) {
    for (let i = 0; i < N * N; i++) {
      if (this.kind[i] !== K.ZONE) { if (this.tx[i] || this.bt[i]) { this.tx[i] = 0; this.bt[i] = 0; } continue; }
      if (this.bt[i] > 0) { this.bt[i] -= dt; if (this.bt[i] <= 0) { this.bt[i] = 0; this.lvl[i]++; if (this.lvl[i] === 1) this.vari[i] = (this.r() * 255) | 0; this.touch(i); this.emit('grow', { i }); this.utilDirty = true; this.stats.lvlUps++; this.addXp(8 * this.lvl[i] * this.zone[i]); } continue; }
      if (this.lvl[i]) { if (this.abandonReason(i)) this.ab[i] += dt; else this.ab[i] = Math.max(0, this.ab[i] - dt * 2); } else this.ab[i] = 0;
      if (this.lvl[i] && this.biOk(i) && this.ab[i] < 40) { const r = this.biRate(i), cap = r * BI_CAP; if (this.tx[i] < cap) this.tx[i] = Math.min(cap, this.tx[i] + r * dt); }
    }
  }

  // ---------- Simpan / muat ----------
  serialize() {
    const bis = []; if (this.bi) for (let i = 0; i < N * N; i++) if (this.tx[i] >= 1 || this.bt[i] > 0) bis.push([i, Math.round(this.tx[i]), Math.round(this.bt[i] * 10) / 10]);
    const enc = (a) => { let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
    return { v: 2, entry: this.entry, bi: this.bi, cash: this.cash, keys: this.keys, stoBonus: this.stoBonus, xp: this.xp, plv: this.plv, bis, inv: this.inv, queues: this.queues, policies: this.policies, spec: this.spec, sandbox: this.sandbox, rlvl: enc(this.rlvl), blvl: enc(this.blvl), map: this.map.id, money: this.money, t: this.t, month: this.month, tax: this.tax, happy: this.happy, demand: this.demand, hist: this.hist,
      stats: this.stats, mission: this.mission, ach: this.ach, daily: this.daily, won: this.won, weather: this.weather,
      kind: enc(this.kind), zone: enc(this.zone), lvl: enc(this.lvl), vari: enc(this.vari), bld: enc(this.bld), tree: enc(this.tree), own: Array.from(this.own).map((v, i) => v >= 0 && v !== i ? i - v : 0) };
  }
  load(d) {
    const dec = (s, a) => { const b = atob(s); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); };
    for (const k of ['kind', 'zone', 'lvl', 'vari', 'bld', 'tree']) if (d[k]) dec(d[k], this[k]);
    this.entry = d.entry ?? -1; if (d.entry === undefined) this.makeEntry();
    if (d.rlvl) dec(d.rlvl, this.rlvl); if (d.blvl) dec(d.blvl, this.blvl); this.policies = d.policies || {}; this.spec = d.spec || null; this.sandbox = !!d.sandbox; this.bi = !!d.bi; this.stoBonus = d.stoBonus || 0; this.cash = d.cash ?? 50; this.keys = d.keys || 0; this.xp = d.xp || 0; this.plv = d.plv || 1; if (d.bis) for (const [i, a, b] of d.bis) { this.tx[i] = a; this.bt[i] = b; } this.inv = d.inv || {}; this.queues = d.queues || {};
    for (let i = 0; i < N * N; i++) { if (this.kind[i] === K.ROAD && !this.rlvl[i]) this.rlvl[i] = 1; if (this.kind[i] === K.BLD && !this.blvl[i]) this.blvl[i] = 1; }
    for (const k of ['money', 't', 'month', 'tax', 'happy', 'demand', 'hist', 'stats', 'mission', 'ach', 'daily', 'won']) if (d[k] !== undefined) this[k] = d[k];
    this.stats = Object.assign({ roads: 0, fires: 0, firesOut: 0, floods: 0, lvlUps: 0, taxSum: 0, parks: 0, servs: 0 }, this.stats);
    for (let i = 0; i < N * N; i++) this.own[i] = this.kind[i] === K.BLD ? i - (d.own[i] || 0) : -1;
    for (let i = 0; i < N * N; i++) if (this.kind[i] === K.RUBBLE) this.kind[i] = this.zone[i] ? K.ZONE : K.EMPTY;
    this.netDirty = true; this.covDirty = true; this.rebuildNet(); this.updateCoverage(); this.updateUtil(); this.recount(); this.analyze();
  }
}

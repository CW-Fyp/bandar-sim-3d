// Bandar Sim 3D — pemain, kamera, input, UI, kitaran siang-malam, cuaca, misi & simpanan.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ITEMS, BI_COST, BI_TIME, UPG_ITEMS, LV_TITLES } from './data.js';
import { N, E, B, Z, ZNAME, CAP, COST, BLD, BKEYS, MAPS, RANKS, WIN_POP, MISSIONS, DAILY, ACH, ACTIONS, DEFAULT_KEYS, MONTHS, RLV, POLICIES, SPECS, SEASON_N, seasonOf, canUpgrade, maxLvl } from './data.js';
import { advise, stallWhy as stallWhy0 } from './advisor.js';
const stallWhy = (z) => stallWhy0(G.sim, z);
import { generateMap, buildTerrain, buildWater, buildSky, T } from './world.js';
import { makeMaterials } from './models.js';
import { Sim, K } from './sim.js';
import { CityView, tw } from './city.js';
import { Traffic } from './traffic.js';
import { Peds } from './peds.js';
import { loadKit } from './kit.js';
import { initAudio, setAudio, setAmbient, SFX } from './audio.js';
import { loadSet, saveSet, makeDaily, today, listSlots, loadSlot, saveSlot, delSlot, renameSlot, newSlotId, listFriends, addFriend, delFriend, encodeCity, decodeCity } from './save.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const money = (n) => (n < 0 ? '-$' : '$') + fmt(Math.abs(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const PAGES_URL = 'https://cw-fyp.github.io/bandar-sim-3d/';
const inPreview = () => /claude|anthropic/.test(location.hostname) || window.top !== window;
let ST = loadSet();
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

// ---------- Renderer & babak ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 2000);
scene.fog = new THREE.Fog('#bfe3ff', 80, 320);
const hemi = new THREE.HemisphereLight('#cfe8ff', '#5c6b3a', 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2d6', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const mats = makeMaterials();
{ // peta persekitaran ringkas (langit kecerunan) untuk pantulan kaca
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#4f8fd8'); g.addColorStop(0.48, '#d8ecff'); g.addColorStop(0.52, '#8a9a7a'); g.addColorStop(1, '#3d4a35'); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(t).texture; mats.winO.envMap = env; mats.winR.envMap = env; mats.winR.envMapIntensity = 0.4; pm.dispose();
}
const sky = buildSky(); scene.add(sky);
const water = buildWater(); scene.add(water);
// MSAA pada sasaran composer: tanpa ini tepi bangunan berkotak-kotak
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.5, 0.85); composer.addPass(bloom); composer.addPass(new OutputPass());
let quality = ST.quality === 'low' ? 'low' : 'high';

function resize() {
  const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix();
  const dpr = window.devicePixelRatio || 1; renderer.setPixelRatio(quality === 'high' ? Math.min(dpr, isTouch ? 1.75 : 2) : Math.min(dpr, 1) * (isTouch ? 0.85 : 1));
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  if (G.view) for (const s of [G.view.fxAdd, G.view.fxN]) s.p.material.uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
}
function setQuality(q, auto = false) {
  quality = q; const sh = q === 'high'; for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = sh ? 4 : 0; rt.dispose(); } sun.castShadow = sh; renderer.shadowMap.enabled = sh;
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true)); });
  if (G.traffic) G.traffic.setCap(carCap()); if (G.peds) G.peds.setCap(q === 'low' ? 40 : 90); resize();
  if (auto) toast('Grafik diturunkan ke RENDAH supaya lebih lancar');
}
const carCap = () => Math.round(({ many: 140, normal: 90, few: 40 }[ST.cars] || 90) * (quality === 'low' ? 0.5 : 1));

// ---------- Dunia ----------
const G = { map: null, gen: null, terrain: null, sim: null, view: null, traffic: null, demo: true, speed: 1, tod: 0.42, wx: 0, flash: 0, playing: false };
const cam = { x: 0, z: 0, dist: 34, yaw: 0.75, pitch: 0.85, tx: 0, tz: 0, tdist: 34, tyaw: 0.75, tpitch: 0.85 };

function unloadWorld() {
  if (G.view) G.view.dispose(); if (G.terrain) { scene.remove(G.terrain.mesh); G.terrain.mesh.geometry.dispose(); }
  if (G.traffic) { for (const m of G.traffic.meshes) scene.remove(m); scene.remove(G.traffic.lights); }
  if (G.view) scene.remove(G.view.rain); if (G.peds) G.peds.dispose();
}
function loadWorld(map, save = null, demo = false) {
  unloadWorld();
  G.map = map; G.demo = demo; G.gen = generateMap(map); G.terrain = buildTerrain(map, G.gen.terr); scene.add(G.terrain.mesh);
  const sim = new Sim(map, G.gen); G.sim = sim; sim.disasters = ST.disasters;
  if (save) sim.load(save); else if (demo) buildDemo(sim);
  sim.rebuildNet(); sim.updateCoverage(); sim.updateUtil(); sim.recount(); sim.analyze();
  if (demo) { sim.pow.fill(1); sim.wat.fill(1); sim.recount(); }
  G.view = new CityView(scene, sim, G.gen, G.terrain, mats, quality); G.view.setIconsVisible(!demo && ST.icons);
  G.traffic = new Traffic(sim, scene, carCap()); G.peds = new Peds(sim, scene, quality === 'low' ? 40 : 90);
  if (!sim.daily || sim.daily.date !== today()) sim.daily = makeDaily(sim.pop);
  G.lastPop = sim.pop; resize();
}
function buildDemo(sim) {
  sim.money = 1e9; sim.unlockAll = true; const c = N / 2;
  for (let z = 6; z < N - 6; z++) for (let x = 6; x < N - 6; x++) { const i = z * N + x; if (!sim.buildable(i)) continue; if (Math.hypot(x - c, z - c) > 26) continue; if (x % 6 === 2 || z % 6 === 2) sim.road(i); }
  const tryPlace = (key, near) => { for (let k = 0; k < 400; k++) { const r = near ? 6 + k * 0.05 : 22, x = Math.round(c + (Math.random() - 0.5) * r * 2), z = Math.round(c + (Math.random() - 0.5) * r * 2); if (!sim.canPlace(key, x, z) && sim.roadNeighbors(z * N + x).length) { sim.place(key, x, z); return; } } };
  for (const k of ['tvt', 'stadium', 'ferris', 'clock', 'hosp', 'bigpark', 'plaza', 'park', 'park', 'school', 'fire', 'police', 'wind', 'wind']) tryPlace(k, ['tvt', 'clock', 'plaza'].includes(k));
  for (let i = 0; i < N * N; i++) {
    if (sim.kind[i] || !sim.buildable(i)) continue; const x = i % N, z = (i / N) | 0, d = Math.hypot(x - c, z - c); if (d > 25) continue;
    let adj = false; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (z + dz) * N + x + dx; if (sim.in(x + dx, z + dz) && sim.kind[j] === K.ROAD) adj = true; } if (!adj) continue;
    const t = x < c - 13 ? Z.I : d < 8 ? Z.C : Math.random() < 0.18 ? Z.C : Z.R; sim.setZone(i, t);
    sim.lvl[i] = t === Z.I ? (Math.random() < 0.5 ? 2 : 1) : d < 7 ? 3 : d < 13 ? (Math.random() < 0.4 ? 3 : 2) : d < 19 ? 2 : 1; sim.vari[i] = (Math.random() * 255) | 0;
  }
  sim.money = 0; sim.unlockAll = false; sim.dirty.clear();
}

// ---------- Kamera ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function groundAt(cx, cy) { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; }
function tileAt(cx, cy) { const p = groundAt(cx, cy); if (!p) return null; const x = Math.floor(p.x + N / 2), z = Math.floor(p.z + N / 2); return { x, z, in: x >= 0 && z >= 0 && x < N && z < N, i: z * N + x }; }
function placeCamera(dt) {
  const k = Math.min(1, dt * 12); cam.x = lerp(cam.x, cam.tx, k); cam.z = lerp(cam.z, cam.tz, k); cam.dist = lerp(cam.dist, cam.tdist, k); cam.pitch = lerp(cam.pitch, cam.tpitch, k);
  let dy = cam.tyaw - cam.yaw; cam.yaw += dy * k;
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.x + Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist + 0.5, cam.z + Math.cos(cam.yaw) * cp * cam.dist);
  camera.lookAt(cam.x, 0, cam.z);
}
function clampCam() { const L = N / 2 + 6; cam.tx = clamp(cam.tx, -L, L); cam.tz = clamp(cam.tz, -L, L); cam.tdist = clamp(cam.tdist, 5, 85); cam.tpitch = clamp(cam.tpitch, 0.384, 1.257); }
function camAct(a, amt = 1) {
  if (a === 'rotL') cam.tyaw += 0.35 * amt; if (a === 'rotR') cam.tyaw -= 0.35 * amt; if (a === 'zin') cam.tdist *= Math.pow(0.82, amt); if (a === 'zout') cam.tdist /= Math.pow(0.82, amt);
  if (a === 'tiltU') cam.tpitch += 0.12 * amt; if (a === 'tiltD') cam.tpitch -= 0.12 * amt;
  if (a === 'tilt') { const p = [0.5, 0.85, 1.2]; const i = p.findIndex((v) => v > cam.tpitch + 0.05); cam.tpitch = p[i < 0 ? 0 : i]; }
  if (['up', 'down', 'left', 'right'].includes(a)) { const s = cam.dist * 0.04 * amt, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    if (a === 'up') { cam.tx += fx * s; cam.tz += fz * s; } if (a === 'down') { cam.tx -= fx * s; cam.tz -= fz * s; } if (a === 'left') { cam.tx += fz * s; cam.tz -= fx * s; } if (a === 'right') { cam.tx -= fz * s; cam.tz += fx * s; } }
  clampCam();
}

// ---------- Alat ----------
const tool = { t: null, zone: 0, key: null, rl: 1 };
const CATS = [
  { id: 'view', n: 'Lihat', ic: 'i-view' }, { id: 'road', n: 'Jalan', ic: 'i-road' }, { id: 'zone', n: 'Zon', ic: 'i-zone' },
  { id: 'util', n: 'Utiliti', ic: 'i-util' }, { id: 'prod', n: 'Kilang', ic: 'i-zone' }, { id: 'serv', n: 'Awam', ic: 'i-serv' }, { id: 'rec', n: 'Taman', ic: 'i-rec' }, { id: 'mark', n: 'Mercu', ic: 'i-mark' }, { id: 'bull', n: 'Roboh', ic: 'i-bull' }, { id: 'city', n: 'Bandar', ic: 'i-goal' },
];
let openCat = null;
function buildCats() {
  $('cats').innerHTML = CATS.map((c) => `<button data-cat="${c.id}"><svg><use href="#${c.ic}"/></svg>${c.n}</button>`).join('');
  $('cats').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; SFX.tab(); pickCat(b.dataset.cat); };
}
function pickCat(id) {
  closeInfo();
  if (id === 'view') { setTool(null); openCat = null; }
  else if (id === 'road') { openCat = openCat === 'road' ? null : 'road'; if (openCat) setTool('road'); }
  else if (id === 'bull') { setTool('bull'); openCat = null; }
  else openCat = openCat === id ? null : id;
  renderSub(); markCats();
}
function markCats() { for (const b of $('cats').children) { const id = b.dataset.cat; b.classList.toggle('on', openCat === id || (tool.t === 'road' && id === 'road') || (tool.t === 'bull' && id === 'bull') || (!tool.t && !openCat && id === 'view') || (tool.t === 'zone' && id === 'zone' && !openCat) || (tool.t === 'bld' && !openCat && BLD[tool.key].cat === id)); } }
function renderSub() {
  const el = $('sub'); if (!openCat) { el.classList.add('hidden'); return; } el.classList.remove('hidden'); const pop = G.sim.pop;
  if (openCat === 'road') {
    el.innerHTML = [1, 2, 3].map((l) => `<button class="item ${tool.t === 'road' && tool.rl === l ? 'on' : ''}" data-rl="${l}"><b>T${l} · ${RLV[l].n}</b><span>${money(COST.roadL[l])}/petak</span><em>${RLV[l].d} Seret tahap lebih tinggi di atas jalan sedia ada untuk naik taraf.</em></button>`).join('');
  } else if (openCat === 'city') {
    const tips = advise(G.sim, counts()).filter((t) => t.lv !== 'info').length;
    el.innerHTML = [['tip', 'Penasihat', tips ? tips + ' perkara perlu perhatian' : 'Tip & cadangan'], ['dasar', 'Dasar', 'Polisi bandar'], ['spec', 'Pengkhususan', 'Bonus bandar'], ['foto', 'Mod foto', 'Kamera sinematik'], ['undo', 'Buat asal', 'Batalkan binaan terakhir']].map(([k, n, d]) => `<button class="item" data-city="${k}"><b>${n}</b><em>${d}</em></button>`).join('');
  } else if (openCat === 'zone') {
    const z = [[1, 'Kediaman', '#43c45a', 'Rumah & pangsapuri'], [2, 'Perniagaan', '#3d8ff0', 'Kedai & pejabat'], [3, 'Industri', '#f2b134', 'Kilang & gudang'], [0, 'Nyahzon', '#9fb4c8', 'Buang zon kosong']];
    el.innerHTML = z.map(([k, n, c, d]) => `<button class="item ${tool.t === 'zone' && tool.zone === k ? 'on' : ''}" data-zone="${k}"><i style="background:${c}"></i><b>${n}</b><span>${k ? '$' + COST.zone + '/petak' : 'Percuma'}</span><em>${d}</em></button>`).join('');
  } else {
    el.innerHTML = BKEYS.filter((k) => BLD[k].cat === openCat || (openCat === 'svc' && (BLD[k].cat === 'util' || BLD[k].cat === 'serv')) || (openCat === 'spc' && (BLD[k].cat === 'rec' || BLD[k].cat === 'mark'))).map((k) => { const b = BLD[k], lock = b.unlock > G.sim.prog;
      return `<button class="item ${lock ? 'lock' : ''} ${tool.key === k ? 'on' : ''}" data-key="${k}"><b>${b.n}</b><span>${lock ? (G.sim.bi ? 'Level ' + G.sim.lvFor(b.unlock) : 'Buka: ' + fmt(b.unlock) + ' org') : money(b.cost)}</span><em>${b.pw ? 'Letrik +' + b.pw : b.wt ? 'Air +' + b.wt : b.r ? 'Liputan ' + b.r + ' petak' : ''} · ${b.size}×${b.size}</em></button>`; }).join('');
  }
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; SFX.click();
    if (b.dataset.rl) { tool.rl = +b.dataset.rl; openCat = null; setTool('road'); toast(RLV[tool.rl].n + ' dipilih'); renderSub(); markCats(); return; }
    if (b.dataset.city) { const k = b.dataset.city; openCat = null; renderSub(); markCats(); if (k === 'undo') doUndo(); else if (k === 'foto') startPhoto(); else openCity(k); return; }
    if (b.dataset.zone !== undefined) { setTool('zone', +b.dataset.zone); }
    else { const k = b.dataset.key; if (BLD[k].unlock > G.sim.prog) { toast(G.sim.bi ? `${BLD[k].n} dibuka pada Level ${G.sim.lvFor(BLD[k].unlock)}` : `${BLD[k].n} dibuka pada ${fmt(BLD[k].unlock)} penduduk`, 'bad'); return; } setTool('bld', 0, k); toast(BLD[k].d); }
    openCat = null; renderSub(); markCats(); };
}
function setTool(t, zone = 0, key = null) {
  pending = null; $('confirm').classList.add('hidden'); tool.t = t; tool.zone = zone; tool.key = key; drag = null; G.view && G.view.showTiles([], '#fff'); G.view && G.view.showGhost(null);
  const name = t === 'road' ? `Jalan T${tool.rl} — seret untuk bina` : t === 'bull' ? 'Roboh — seret kawasan' : t === 'zone' ? (zone ? 'Zon ' + ZNAME[zone] : 'Nyahzon') + ' — seret kawasan' : t === 'bld' ? BLD[key].n + ' — ketik untuk letak' : '';
  $('toolTag').classList.toggle('hidden', !t); $('toolName').textContent = name; markCats();
}
$('toolX').onclick = () => { SFX.click(); setTool(null); };

// ---------- Input penunjuk ----------
const ptrs = new Map(); let pending = null, drag = null, gest = null, tapInfo = null;
// Lanjutkan laluan jalan 4-sambungan ke petak t. Gerak ke petak sebelumnya = undur (buang).
function extendPath(t) {
  const P = drag.path; let cx = P[P.length - 1] % N, cz = (P[P.length - 1] / N) | 0, guard = 0;
  while ((cx !== t.x || cz !== t.z) && guard++ < 200) {
    const dx = t.x - cx, dz = t.z - cz;
    // langkah ikut paksi yang lebih jauh dari petak terakhir (garisan lurus bertangga)
    if (Math.abs(dx) >= Math.abs(dz)) cx += Math.sign(dx); else cz += Math.sign(dz);
    const id = cz * N + cx, k = P.lastIndexOf(id);
    if (k >= 0) P.length = k + 1; else P.push(id);
  }
}
function previewDrag() {
  if (!drag) return; const { a, b } = drag; const list = [];
  if (tool.t === 'road') { // laluan bebas: ikut jari, selekoh di mana jari belok; undur = padam
    for (const p of drag.path) if (p >= 0 && p < N * N) list.push(p);
  } else { const x0 = clamp(Math.min(a.x, b.x), 0, N - 1), x1 = clamp(Math.max(a.x, b.x), 0, N - 1), z0 = clamp(Math.min(a.z, b.z), 0, N - 1), z1 = clamp(Math.max(a.z, b.z), 0, N - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) list.push(z * N + x); }
  drag.list = list.slice(0, 900); const s = G.sim;
  let cost = 0, n = 0;
  const col = (i) => {
    if (tool.t === 'road') { if (s.terr[i] === T.HILL || s.kind[i] === K.BLD) return '#ff5a4a'; const br = s.terr[i] === T.WATER, tb = br ? COST.bridgeL : COST.roadL; if (s.kind[i] !== K.ROAD) { n++; cost += tb[tool.rl]; } else if ((s.rlvl[i] || 1) < tool.rl) { n++; cost += tb[tool.rl] - tb[s.rlvl[i] || 1]; return '#ffd54a'; } else return '#ffffff44'; return br ? '#7fd3ff' : '#e8eef3'; }
    if (tool.t === 'zone') { if (!s.buildable(i) || s.kind[i] === K.ROAD || s.kind[i] === K.BLD) return '#ff5a4a33'; if (tool.zone && !(s.kind[i] === K.ZONE && s.zone[i] === tool.zone)) { n++; cost += COST.zone; } return ['#ffffff', '#43c45a', '#3d8ff0', '#f2b134'][tool.zone]; }
    if (tool.t === 'bull') { if (s.kind[i] || s.tree[i]) { n++; cost += s.kind[i] ? COST.bulldoze : COST.tree; return '#ff5a4a'; } return '#ffffff55'; }
    return '#fff';
  };
  G.view.showTiles(drag.list, col); drag.n = n; drag.cost = cost;
  $('toolName').textContent = `${tool.t === 'road' ? 'Jalan T' + tool.rl : tool.t === 'bull' ? 'Roboh' : tool.zone ? 'Zon ' + ZNAME[tool.zone] : 'Nyahzon'}: ${n} petak · ${money(cost)}`;
}
function applyList(list) {
  const s = G.sim; let ok = 0; const sn = snap(list), lbl = tool.t;
  for (const i of list) { let r = false;
    if (tool.t === 'road') r = s.road(i, tool.rl); else if (tool.t === 'zone') r = s.setZone(i, tool.zone); else if (tool.t === 'bull') r = s.bulldoze(i);
    if (r) ok++; else if (s.money < 3) break; }
  if (ok) { pushUndo(sn, lbl); (tool.t === 'road' ? SFX.road : tool.t === 'bull' ? SFX.bull : SFX.zone)(); } else SFX.error();
  setTool(tool.t, tool.zone, tool.key); flushEvents();
}
// ---------- Buat asal (pulihkan petak yang terjejas + pulangkan duit) ----------
const TF = ['kind', 'zone', 'lvl', 'vari', 'bld', 'tree', 'rlvl', 'blvl'];
G.undo = [];
function footprint(list) { const s = G.sim, set = new Set(); for (const i of list) { if (s.kind[i] === K.BLD) { const a = s.own[i], sz = BLD[BKEYS[s.bld[a] - 1]].size; for (let dz = 0; dz < sz; dz++) for (let dx = 0; dx < sz; dx++) set.add(a + dz * N + dx); } else set.add(i); } return [...set]; }
function snap(list) { const s = G.sim, tiles = footprint(list); return { tiles, rec: tiles.map((i) => [...TF.map((f) => s[f][i]), s.own[i], s.fire[i]]), money: s.money }; }
function pushUndo(sn, label) { const s = G.sim; G.undo.push({ tiles: sn.tiles, rec: sn.rec, cost: s.sandbox ? 0 : sn.money - s.money, label }); if (G.undo.length > 12) G.undo.shift(); updateUndoBtn(); }
function doUndo() {
  const u = G.undo.pop(); if (!u) { toast('Tiada apa untuk dibuat asal'); return; } const s = G.sim; if (pending) cancelPending();
  u.tiles.forEach((i, k) => { const r = u.rec[k]; TF.forEach((f, j) => (s[f][i] = r[j])); s.own[i] = r[TF.length]; s.fire[i] = r[TF.length + 1]; s.touch(i); });
  if (!s.sandbox) s.money += u.cost; s.netDirty = s.covDirty = s.utilDirty = true; SFX.click(); toast(`Dibuat asal${u.cost > 0 ? ' — ' + money(u.cost) + ' dipulangkan' : ''}`, 'good'); updateUndoBtn(); closeInfo();
}
function updateUndoBtn() { $('bUndo').classList.add('hidden'); } // butang terapung dibuang: Buat asal kini dalam panel maklumat (sebelah Naik taraf) & menu Bandar
const undoBtn = () => { const u = G.undo[G.undo.length - 1]; return u && !G.visit ? `<button data-act="undo">↶ Buat asal${u.cost > 0 ? ' · ' + money(u.cost) : ''}</button>` : ''; };
$('bUndo').onclick = doUndo;
// Pengesahan: binaan hanya dikenakan kos selepas tekan Sahkan
function setPending(p) {
  pending = p; const bar = $('confirm');
  if (!p) { bar.classList.add('hidden'); $('toolTag').classList.toggle('hidden', !tool.t); return; }
  $('cText').textContent = p.label; $('cOk').disabled = G.sim.money < p.cost; $('cOk').textContent = G.sim.money < p.cost ? 'Duit tak cukup' : 'Sahkan · ' + money(p.cost);
  bar.classList.remove('hidden'); $('toolTag').classList.add('hidden');
}
function cancelPending() { if (!pending) return; const t = pending.t; setPending(null); G.view.showTiles([], '#fff'); if (t === 'bld') G.view.showGhost(null); SFX.click(); }
function confirmPending() {
  const p = pending; if (!p) return;
  if (G.sim.money < p.cost) { SFX.error(); toast('Duit tak cukup', 'bad'); return; }
  if (p.t === 'bld') { const sz = BLD[p.key].size, fl = []; for (let dz = 0; dz < sz; dz++) for (let dx = 0; dx < sz; dx++) fl.push((p.gz + dz) * N + p.gx + dx); const sn = snap(fl); if (G.sim.place(p.key, p.gx, p.gz)) { pushUndo(sn, 'bld'); SFX.build(); } else SFX.error(); setPending(null); G.view.showGhost(null); flushEvents(); return; }
  setPending(null); applyList(p.list);
}
function holdDrag() {
  if (!drag || !drag.list || !drag.list.length) { drag = null; return; }
  if (!drag.n) { drag = null; G.view.showTiles([], '#fff'); SFX.error(); return; } // tiada apa nak dibina
  setPending({ t: tool.t, list: drag.list, cost: drag.cost, label: `${tool.t === 'road' ? 'Jalan T' + tool.rl : tool.t === 'bull' ? 'Roboh' : tool.zone ? 'Zon ' + ZNAME[tool.zone] : 'Nyahzon'}: ${drag.n} petak` }); drag = null;
}
$('cOk').onclick = confirmPending; $('cNo').onclick = cancelPending;
function ghostAt(t) { if (!t) { G.view.showGhost(null); return; } const s = BLD[tool.key].size, x = t.x - (s > 1 ? 0 : 0), z = t.z; tool.gx = x; tool.gz = z; G.view.showGhost(tool.key, x, z, !G.sim.canPlace(tool.key, x, z)); }
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// elak 'klik hantu' selepas sentuhan (klik tersasar ke panel yang baru dibuka)
canvas.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
canvas.addEventListener('pointerdown', (e) => {
  if (!G.playing) return; initAudio(); canvas.setPointerCapture(e.pointerId);
  if (e.isPrimary) { ptrs.clear(); gest = null; } // buang penunjuk basi
  if (openCat && e.isPrimary) { openCat = null; renderSub(); markCats(); } // sentuh peta = tutup sub-menu
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, t: performance.now() });
  if (ptrs.size === 2) { drag = null; G.view.showTiles([], '#fff'); const [p, q] = [...ptrs.values()]; gest = { d: Math.hypot(p.x - q.x, p.y - q.y), a: Math.atan2(q.y - p.y, q.x - p.x), m: groundAt((p.x + q.x) / 2, (p.y + q.y) / 2) }; return; }
  if (ptrs.size > 2) return;
  if (e.button === 0 && pending && tool.t) { const keep = pending.t === 'bld'; setPending(null); if (!keep) G.view.showTiles([], '#fff'); }
  if (e.button === 0 && (tool.t === 'road' || tool.t === 'zone' || tool.t === 'bull')) { const t = tileAt(e.clientX, e.clientY); if (t) { drag = { a: t, b: t, path: [t.z * N + t.x] }; previewDrag(); } }
  if (e.button === 0 && tool.t === 'bld') ghostAt(tileAt(e.clientX, e.clientY));
  if (e.button === 0 && !tool.t) tapInfo = { g: groundAt(e.clientX, e.clientY) };
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (G.playing && tool.t === 'bld' && e.pointerType === 'mouse' && !pending) ghostAt(tileAt(e.clientX, e.clientY)); return; }
  const px = p.x, py = p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2 && gest) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    cam.tdist *= gest.d / Math.max(d, 1); cam.tyaw += (ang - gest.a) * (ST.invertRot ? -1 : 1); gest.d = d; gest.a = ang; cam.dist = cam.tdist; cam.yaw = cam.tyaw; placeCamera(1);
    const m = groundAt((a.x + b.x) / 2, (a.y + b.y) / 2); if (m && gest.m) { cam.tx += gest.m.x - m.x; cam.tz += gest.m.z - m.z; cam.x = cam.tx; cam.z = cam.tz; placeCamera(1); }
    gest.m = groundAt((a.x + b.x) / 2, (a.y + b.y) / 2); clampCam(); return; }
  if (p.b === 2) { cam.tyaw -= (e.clientX - px) * 0.008; cam.tpitch += (e.clientY - py) * 0.005; clampCam(); return; }
  if (drag) { const t = tileAt(e.clientX, e.clientY); if (t && (t.x !== drag.b.x || t.z !== drag.b.z)) { if (tool.t === 'road') extendPath(t); drag.b = t; previewDrag(); } return; }
  if (tool.t === 'bld' && p.b === 0) { ghostAt(tileAt(e.clientX, e.clientY)); return; }
  if (p.b === 1 || (p.b === 0 && !tool.t)) { const g0 = groundAt(px, py), g1 = groundAt(e.clientX, e.clientY); if (g0 && g1) { cam.tx += g0.x - g1.x; cam.tz += g0.z - g1.z; cam.x = cam.tx; cam.z = cam.tz; clampCam(); } }
});
function endPtr(e) {
  const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
  if (gest) { if (ptrs.size < 2) gest = null; if (ptrs.size === 1) { const q = [...ptrs.values()][0]; q.sx = -999; } return; }
  const moved = Math.hypot(p.x - p.sx, p.y - p.sy);
  G.lastTap = { moved: Math.round(moved), ms: Math.round(performance.now() - p.t), tool: tool.t, drag: !!drag, b: p.b };
  if (drag) { holdDrag(); return; }
  if (tool.t === 'bld' && p.b === 0) { const t = tileAt(e.clientX, e.clientY); if (t) { ghostAt(t); const err = G.sim.canPlace(tool.key, tool.gx, tool.gz); if (err) { SFX.error(); toast(err, 'bad'); flushEvents(); } else setPending({ t: 'bld', key: tool.key, gx: tool.gx, gz: tool.gz, cost: BLD[tool.key].cost, label: BLD[tool.key].n }); } return; }
  if (!tool.t && p.b === 0 && moved < 12 && performance.now() - p.t < 1000) { const t = tileAt(e.clientX, e.clientY); if (t && t.in) { const sm = G.sim; if (sm.bi && !G.visit && sm.kind[t.i] === K.ZONE && sm.biReady(t.i)) sm.biCollect(t.i); showInfo(t.i); } else closeInfo(); }
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', (e) => { drag = null; if (pending && pending.t !== 'bld') cancelPending(); G.view && G.view.showTiles([], '#fff'); ptrs.delete(e.pointerId); gest = null; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!G.playing) return; cam.tdist *= Math.pow(1.0015, e.deltaY); clampCam(); }, { passive: false });
// papan kekunci
const held = new Set(); let waitKey = null;
function keyAction(code) { for (const [a, ks] of Object.entries(ST.keys)) if (ks.includes(code)) return a; return null; }
addEventListener('keydown', (e) => {
  if (waitKey) { e.preventDefault(); const [a, slot] = waitKey; ST.keys[a] = [...ST.keys[a]]; ST.keys[a][slot] = e.code === 'Escape' ? '' : e.code; saveSet(ST); waitKey = null; openSettings('keys'); return; }
  if (!G.playing || $('panel').classList.contains('show')) { if (e.code === 'Escape' && $('panel').classList.contains('show')) closePanel(); return; }
  if (pending && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); confirmPending(); return; }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); doUndo(); return; }
  const a = keyAction(e.code); if (!a) return; e.preventDefault();
  if (a === 'pause') setSpeed(G.speed ? 0 : (G.lastSpeed || 1)); else if (a === 'speed') setSpeed(G.speed >= 4 ? 1 : G.speed ? G.speed * 2 : 1);
  else if (a === 'bull') pickCat('bull'); else if (a === 'road') pickCat('road'); else if (a === 'esc') { setTool(null); openCat = null; renderSub(); closeInfo(); }
  else if (['rotL', 'rotR', 'zin', 'zout', 'tiltU', 'tiltD'].includes(a)) camAct(a); else held.add(a);
});
addEventListener('keyup', (e) => { const a = keyAction(e.code); if (a) held.delete(a); });
document.querySelectorAll('#camBtns button').forEach((b) => b.addEventListener('click', () => { SFX.click(); camAct(b.dataset.cam); }));

// ---------- Maklumat petak ----------
let infoI = -1;
const pct = (v) => Math.round(clamp(v, 0, 1) * 100) + '%';
function meter(v, good) { const c = good ? (v > 0.6 ? '#43c45a' : v > 0.3 ? '#f2b134' : '#ff5a4a') : (v > 0.6 ? '#ff5a4a' : v > 0.3 ? '#f2b134' : '#43c45a'); return `<div class="meter"><i style="width:${pct(v)};background:${c}"></i></div>`; }
function showInfo(i) {
  const s = G.sim; infoI = i; let a = i; if (s.kind[i] === K.BLD) a = s.own[i];
  const k = s.kind[a], conn = s.connT && s.connT[a] >= 0; let h = '', acts = '';
  const ubtn = (q) => { const u = s.upgradeInfo(q); return u ? (u.max ? '<button disabled>Tahap maksimum</button>' : `<button data-act="upg">Naik taraf ke T${u.lv + 1} · ${u.use ? money(Math.round(u.cost / 2)) + ' + ' + Object.entries(u.use).map(([k, n]) => n + ' ' + ITEMS[k].n.toLowerCase()).join(', ') + ' (separuh harga)' : money(u.cost)}</button>`) : ''; };
  const chips = (k === K.ZONE || k === K.BLD) ? `<div class="chips"><span class="chip ${conn ? '' : 'no'}">Jalan ${conn ? 'ada' : 'tiada'}</span><span class="chip ${s.pow[a] ? '' : 'no'}">Letrik ${s.pow[a] ? 'ada' : 'tiada'}</span><span class="chip ${s.wat[a] ? '' : 'no'}">Air ${s.wat[a] ? 'ada' : 'tiada'}</span>${s.flood[a] > 0 ? '<span class="chip no">Banjir</span>' : ''}</div>` : '';
  const env = `<div class="kv"><span>Nilai tanah</span><b>${pct(s.lv[a])}</b></div>${meter(s.lv[a], true)}<div class="kv" style="margin-top:6px"><span>Pencemaran</span><b>${pct(s.poll[a])}</b></div>${meter(s.poll[a])}<div class="kv" style="margin-top:6px"><span>Jenayah</span><b>${pct(s.crime[a])}</b></div>${meter(s.crime[a])}
    <div class="kv" style="margin-top:8px"><span>Polis</span><b>${pct(s.cov.police[a])}</b><span>Bomba</span><b>${pct(s.cov.fire[a])}</b><span>Kesihatan</span><b>${pct(s.cov.health[a])}</b><span>Pendidikan</span><b>${pct(s.cov.edu[a])}</b></div>`;
  if (k === K.ZONE) { const z = s.zone[a], l = s.lvl[a];
    h = `<h4>${l ? ['', 'Rumah', 'Kedai', 'Kilang'][z] + ' tahap ' + l : 'Zon ' + ZNAME[z] + ' kosong'}</h4><div class="sub2">${l ? (z === 1 ? CAP[1][l] + ' penduduk' : CAP[z][l] + ' pekerjaan') : !conn ? 'Perlu bersebelahan jalan' : !s.pow[a] || !s.wat[a] ? 'Menunggu letrik & air' : stallWhy(z)}</div>${chips}${env}`;
    if (s.bi) { const rd = Math.floor(s.tx[a]); h = h.replace(/<div class="sub2">.*?<\/div>/, `<div class="sub2">${s.bt[a] > 0 ? (l ? 'Dinaik taraf' : 'Sedang dibina') + ': ' + Math.ceil(s.bt[a]) + ' s lagi' : l && s.isAband(a) ? '⚠️ Bangunan terbiar — sebab: ' + (s.abandonReason(a) || 'pulih…') : l && s.abandonReason(a) ? '⚠️ ' + s.abandonReason(a) + ' — akan terbiar ' + Math.max(0, Math.ceil(40 - s.ab[a])) + ' s lagi' : l ? 'Cukai terkumpul: ' + money(rd) + ' / ' + money(Math.round(s.biRate(a) * 100)) : !conn ? 'Perlu bersebelahan jalan' : !s.pow[a] || !s.wat[a] ? 'Menunggu letrik & air' : 'Tanah kosong — sedia dibina'}</div>`);
      if (s.bt[a] > 0) acts = `<button class="primary" data-act="brush">💵 Siap segera · ${s.rushCost(s.bt[a])} SimCash</button>`; else if (!l) acts = `<button class="primary" data-act="bbuild">Bina · ${money(BI_COST[z])} · ${BI_TIME[z]} s</button>`;
      else acts = (rd >= 1 ? `<button class="primary" data-act="bcol">Kutip ${money(rd)}</button>` : '') + (l < maxLvl(z, true) && s.buyItemsCost(a) ? `<button data-act="bbuy">💵 Beli bahan kurang · ${s.buyItemsCost(a)} SimCash</button>` : '') + (l < maxLvl(z, true) ? `<button data-act="bupg">Naik taraf · ${Object.entries(UPG_ITEMS[l + 1]).map(([k, n]) => n + ' ' + ITEMS[k].n.toLowerCase()).join(' + ')} + ${money(Math.round(BI_COST[z] * 1.5 * l))}</button>` : '<button disabled>Tahap maksimum</button>'); acts += `<button class="danger" data-act="bull">Roboh</button>`; }
    else acts = undoBtn() + `<button class="danger" data-act="bull">Roboh</button>`; }
  else if (k === K.BLD) { const key = BKEYS[s.bld[a] - 1], b = BLD[key];
    h = `<h4>${b.n}${canUpgrade(b) ? ' · Tahap ' + (s.blvl[a] || 1) : ''}</h4><div class="sub2">${b.d}</div>${chips}<div class="kv"><span>Penyelenggaraan</span><b>${money(b.up)}/bln</b>${b.pw ? `<span>Bekalan letrik</span><b>${fmt(b.pw * (key === 'wind' ? s.windBonus(a) : 1))}</b>` : ''}${b.wt ? `<span>Bekalan air</span><b>${fmt(b.wt)}</b>` : ''}${b.r ? `<span>Jejari liputan</span><b>${b.r} petak</b>` : ''}${b.jobs ? `<span>Pekerjaan</span><b>${b.jobs}</b>` : ''}</div>`;
    const pk = s.prodKind(a); if (pk) { const q = s.queues[a] || [], rd = s.readyCount(a), on = pk.prod === 'factory' || (s.pow[a] && s.wat[a]);
      h += `<div class="kv" style="margin-top:8px"><span>Slot guna</span><b>${q.length}/${pk.slots}</b><span>Siap dikutip</span><b>${rd}</b><span>Stor</span><b>${s.stored()}/${s.stoCap}</b></div>${on ? '' : '<div class="chips"><span class="chip no">Perlu letrik & air untuk berfungsi</span></div>'}`; }
    if (b.store) h += `<div class="kv" style="margin-top:8px"><span>Kapasiti stor kini</span><b>${s.stored()}/${s.stoCap}</b></div>`;
    acts = (pk ? `<button class="primary" data-act="prod">Pengeluaran${s.readyCount(a) ? ' (' + s.readyCount(a) + ' siap)' : ''}</button>` : '') + ubtn(a) + undoBtn() + `<button class="danger" data-act="bull">Roboh</button>`; }
  else if (k === K.ROAD) { const rl = s.rlvl[a] || 1; h = `<h4>${s.terr[a] === T.WATER ? 'Jambatan' : RLV[rl].n} · T${rl}</h4><div class="sub2">Kesesakan: ${pct(s.traf[a] * 1.6 / RLV[rl].cap)}</div>${meter(s.traf[a] * 1.6 / RLV[rl].cap)}`; acts = (rl < 3 ? `<button data-act="rup">Naik taraf T${rl + 1} · ${money((s.terr[a] === T.WATER ? COST.bridgeL : COST.roadL)[rl + 1] - (s.terr[a] === T.WATER ? COST.bridgeL : COST.roadL)[rl])}</button>` : '') + undoBtn() + `<button class="danger" data-act="bull">Roboh</button>`; }
  else if (k === K.RUBBLE) h = `<h4>Runtuhan</h4><div class="sub2">Bangunan terbakar. Akan dibersihkan sendiri.</div>`;
  else { h = `<h4>${['Tanah lapang', 'Air', 'Bukit', 'Pantai pasir'][s.terr[a]]}</h4><div class="sub2">${s.tree[a] ? 'Ada pokok (dibersihkan bila dibina, $' + COST.tree + ').' : s.buildable(a) ? 'Boleh dibina.' : s.terr[a] === T.WATER ? 'Hanya jambatan boleh dibina.' : 'Tidak boleh dibina.'}</div>${s.buildable(a) ? env : ''}`; }
  if (s.fire[a] > 0) { h = `<div class="chips"><span class="chip no">SEDANG TERBAKAR</span></div>` + h; acts = `<button class="fire" data-act="fire">Padam api ($300)</button>` + acts; }
  if ($('info').classList.contains('hidden')) G.infoAt = performance.now();
  const html = `<button class="x" data-act="x" aria-label="Tutup">✕</button>${h}<div class="acts">${acts}</div>`; if (html !== G.infoHtml || $('info').classList.contains('hidden')) { $('info').innerHTML = html; G.infoHtml = html; } $('info').classList.remove('hidden');
  if (k === K.ZONE || k === K.BLD || k === K.ROAD) G.view.showTiles(k === K.BLD ? (() => { const sz = BLD[BKEYS[s.bld[a] - 1]].size, l = []; for (let dz = 0; dz < sz; dz++) for (let dx = 0; dx < sz; dx++) l.push(a + dz * N + dx); return l; })() : [a], '#ffc93c');
  else G.view.showTiles([a], '#ffffff');
}
$('info').onclick = (e) => { const b = e.target.closest('[data-act]'); if (!b || performance.now() - (G.infoAt || 0) < 300) return; const s = G.sim, act = b.dataset.act; SFX.click();
  if (act === 'x') return closeInfo(); if (act === 'bbuild' || act === 'bupg') { const err = act === 'bbuild' ? s.biBuild(infoI) : s.biUpgrade(infoI); if (err) { SFX.error(); toast(err, 'bad'); } showInfo(infoI); return; } if (act === 'bcol') { s.biCollect(infoI); showInfo(infoI); return; } if (act === 'brush') { const err = s.rushBuild(infoI); if (err) { SFX.error(); toast(err, 'bad'); } showInfo(infoI); return; } if (act === 'bbuy') { const err = s.buyItems(infoI); if (err) { SFX.error(); toast(err, 'bad'); } showInfo(infoI); return; } if (act === 'prod') return openProd(infoI); if (act === 'undo') { const keep = infoI; doUndo(); if (G.sim.kind[keep] !== K.EMPTY) showInfo(keep); return; } if (act === 'upg' || act === 'rup' || act === 'bull') { const sn = snap([infoI]); let ok = false; if (act === 'upg') ok = s.upgradeBld(infoI); else if (act === 'rup') ok = s.road(infoI, (s.rlvl[infoI] || 1) + 1); else ok = s.bulldoze(infoI); if (ok) { pushUndo(sn, act); act === 'bull' ? SFX.bull() : SFX.build(); } flushEvents(); if (act === 'bull') closeInfo(); else showInfo(infoI); return; } if (act === 'fire') { if (s.extinguish(s.kind[infoI] === K.BLD ? s.own[infoI] : infoI)) toast('Api dipadam!', 'good'); flushEvents(); showInfo(infoI); } };
function closeInfo() { infoI = -1; $('info').classList.add('hidden'); if (G.view && !drag) G.view.showTiles([], '#fff'); }

// ---------- Penasihat, dasar & pengkhususan ----------
function openCity(tab = 'tip') {
  pauseFor(); const s = G.sim; let body = '';
  if (tab === 'tip') body = advise(s, counts()).map((t) => `<div class="tip ${t.lv}"><div><b>${t.t}</b><span>${t.h}</span></div></div>`).join('');
  if (tab === 'dasar') body = `<p>Dasar menambah kos bulanan tetapi memberi kesan. Hidupkan yang berbaloi.</p>` + Object.entries(POLICIES).map(([k, p]) => `<div class="pol"><div class="grow"><b>${p.n}</b><small>${p.d} · ${money(p.up)}/bln</small></div><button data-pol="${k}" class="${s.policies[k] ? 'on' : ''}">${s.policies[k] ? 'ON' : 'OFF'}</button></div>`).join('')
    + `<h3>Mod Sandbox</h3><div class="pol"><div class="grow"><b>Duit tak terhad</b><small>Sesuai untuk mencuba. Pencapaian misi kewangan tidak bermakna.</small></div><button data-sand="1" class="${s.sandbox ? 'on' : ''}">${s.sandbox ? 'ON' : 'OFF'}</button></div>`;
  if (tab === 'spec') body = `<p>Pilih satu pengkhususan bagi bandar anda (boleh ditukar bila-bila masa; kos pengkhususan baru dikenakan).</p>` + Object.entries(SPECS).map(([k, p]) => { const need = k === 'tech' ? 5000 : 2000, lock = s.pop < need;
    return `<div class="pol"><div class="grow"><b>${p.n}${s.spec === k ? ' ✓' : ''}</b><small>${p.d} · ${money(p.cost)}${lock ? ' · dibuka ' + fmt(need) + ' penduduk' : ''}</small></div><button data-spec="${k}" ${s.spec === k || lock ? 'disabled' : ''}>${s.spec === k ? 'Dipilih' : s.spec ? 'Tukar' : 'Pilih'}</button></div>`; }).join('');
  if (tab === 'stor') { const inv = Object.entries(s.inv).filter(([, n]) => n > 0), tot = inv.reduce((v, [k, n]) => v + n * ITEMS[k].price, 0);
    body = `<p>Bahan daripada Kilang/Kedai disimpan di sini (${s.stored()}/${s.stoCap}; bina <b>Gudang</b> untuk tambah). Jual untuk duit, atau simpan untuk <b>naik taraf bangunan separuh harga</b> (T2: 2 paku + 2 papan, T3: 2 bata + 2 pita).</p>` + (inv.length ? inv.map(([k, n]) => `<div class="pol"><div class="grow"><b>${ITEMS[k].ic} ${ITEMS[k].n} × ${n}</b><small>${money(ITEMS[k].price)} setiap satu</small></div><button data-sell="${k}:1">Jual 1</button><button data-sell="${k}:all">Jual semua</button></div>`).join('') + `<div class="row end"><b style="margin-right:auto">Nilai stor: ${money(tot)}</b></div>` : '<p><i>Stor kosong. Bina Kilang Bahan Mentah (menu Kilang), mula pengeluaran, kemudian kutip.</i></p>') + `<div class="row end"><button data-collect="1">Kutip semua yang siap</button></div>`; }
  openPanel(`<h2>Bandar</h2><div class="tabs">${[['tip', 'Penasihat'], ['dasar', 'Dasar'], ['spec', 'Pengkhususan'], ['stor', 'Stor']].map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${body}<div class="row end"><button class="primary" data-close>Tutup</button></div>`);
  $('panelBody').onclick = (e) => { const t = e.target.closest('[data-tab]'); if (t) { SFX.tab(); openCity(t.dataset.tab); return; }
    const pl = e.target.closest('[data-pol]'); if (pl) { SFX.click(); s.setPolicy(pl.dataset.pol, !s.policies[pl.dataset.pol]); s.covDirty = true; openCity('dasar'); return; }
    const sl = e.target.closest('[data-sell]'); if (sl) { const [k, q] = sl.dataset.sell.split(':'); const v = s.sell(k, q === 'all' ? 'all' : 1); if (v) { SFX.money && SFX.money(); toast('Dijual +' + money(v), 'good'); } openCity('stor'); return; }
    if (e.target.closest('[data-collect]')) { const n = s.collectAll(); toast(n ? n + ' barang dikutip' : 'Tiada yang siap / stor penuh', n ? 'good' : 'bad'); openCity('stor'); return; }
    const sd = e.target.closest('[data-sand]'); if (sd) { SFX.click(); s.sandbox = !s.sandbox; if (!s.sandbox && s.money > 5e8) s.money = 50000; openCity('dasar'); return; }
    const sp = e.target.closest('[data-spec]'); if (sp && !sp.disabled) { if (s.setSpec(sp.dataset.spec)) { SFX.mission(); toast(SPECS[sp.dataset.spec].n + ' dipilih!', 'good'); } else SFX.error(); flushEvents(); openCity('spec'); } };
}

// ---------- Pengeluaran (kilang & kedai) ----------
let prodTimer = 0, anyDown = false; addEventListener('pointerdown', () => { anyDown = true; }, true); addEventListener('pointerup', () => { anyDown = false; }, true); addEventListener('pointercancel', () => { anyDown = false; }, true);
function openProd(a) {
  const s = G.sim, pk = s.prodKind(a); if (!pk) return;
  const recipes = Object.entries(ITEMS).filter(([, it]) => it.make === pk.prod);
  const reqTxt = (it) => it.req ? Object.entries(it.req).map(([k, n]) => `${n}${ITEMS[k].ic}`).join(' + ') : 'percuma';
  openPanel(`<h2>${pk.n}</h2><p id="pStat"></p><h3>Dalam proses</h3><div id="pq" class="hexrow"></div>
    <div class="row end"><button class="primary" data-pcollect="1">Kutip semua siap (<span id="pRd">0</span>)</button></div>
    <h3>Boleh dibuat</h3><div class="hexrow">${recipes.map(([k, it]) => `<button class="hex rc" data-pstart="${k}" title="${it.n}: ${reqTxt(it)} · ${it.time} s · jual ${money(it.price)}"><span class="hi">${it.ic}</span><b>${it.n}</b><small>${reqTxt(it)}</small><small>${it.time} s · ${money(it.price)}</small></button>`).join('')}</div>
    <div class="row end"><button data-close>Tutup</button></div>`);
  const draw = () => { const q = s.queues[a] || [];
    $('pStat').innerHTML = `Stor: <b>${s.stored()}/${s.stoCap}</b> · slot ${q.length}/${pk.slots}${pk.prod === 'factory' ? '' : ' · bahan diambil daripada stor'}`; $('pRd').textContent = s.readyCount(a);
    const sig = pk.slots + ':' + q.map((e) => e.id + (e.done ? 1 : 0)).join(), pq = $('pq');
    if (pq.dataset.sig === sig) { q.forEach((e, n) => { const h = pq.children[n]; if (!h) return; h.style.setProperty('--p', Math.round(100 * (e.done ? 1 : 1 - e.rem / e.total)) + '%'); const t = h.querySelector('small'), r = h.querySelector('.rush'); if (t && !e.done) t.textContent = Math.ceil(e.rem) + ' s'; if (r) r.textContent = '💵 ' + s.rushCost(e.rem); }); return; }
    pq.dataset.sig = sig;
    pq.innerHTML = Array.from({ length: pk.slots }, (_, n) => { const e = q[n]; if (!e) return '<div class="hex slot"><span class="hi">＋</span><small>Slot kosong</small></div>';
      return `<div class="hex slot ${e.done ? 'ok' : ''}" style="--p:${Math.round(100 * (e.done ? 1 : 1 - e.rem / e.total))}%"><span class="hi">${ITEMS[e.id].ic}</span><b>${ITEMS[e.id].n}</b><small>${e.done ? 'Siap!' : Math.ceil(e.rem) + ' s'}</small>${e.done ? '' : `<button class="rush" data-prush="${n}">💵 ${s.rushCost(e.rem)}</button>`}</div>`; }).join(''); };
  draw();
  $('panelBody').onclick = (e) => { const ru = e.target.closest('[data-prush]'); if (ru) { const err = s.rushQueue(a, +ru.dataset.prush); if (err) { SFX.error(); toast(err, 'bad'); } else SFX.money && SFX.money(); draw(); return; }
    const st = e.target.closest('[data-pstart]'); if (st) { const err = s.startRecipe(a, st.dataset.pstart); if (err) { SFX.error(); toast(err, 'bad'); } else SFX.click(); draw(); return; }
    if (e.target.closest('[data-pcollect]')) { const n = s.collect(a); toast(n ? n + ' barang dikutip' : 'Tiada yang siap / stor penuh', n ? 'good' : 'bad'); draw(); } };
  clearInterval(prodTimer); prodTimer = setInterval(() => { if (!$('panel').classList.contains('show') || !$('pq')) return clearInterval(prodTimer); draw(); }, 1000);
}
// ---------- Mod foto ----------
function startPhoto() { G.photo = { spin: true }; document.body.classList.add('photo'); $('photoBar').classList.remove('hidden'); closeInfo(); setTool(null); toast('Mod foto: seret untuk gerak, cubit untuk zum', 'good'); }
function endPhoto() { G.photo = null; document.body.classList.remove('photo'); $('photoBar').classList.add('hidden'); }
$('photoBar').onclick = (e) => { const b = e.target.closest('[data-ph]'); if (!b || !G.photo) return; SFX.click(); const k = b.dataset.ph;
  if (k === 'x') endPhoto(); else if (k === 'spin') G.photo.spin = !G.photo.spin; else if (k === 'snap') G.snap = true; else G.tod = { t1: 0.31, t2: 0.5, t3: 0.72, t4: 0.94 }[k]; };

// ---------- Panel ----------
function openPanel(html, cls = '') { $('panelBody').className = 'sheet ' + cls; $('panelBody').innerHTML = html; $('panel').classList.add('show'); }
function closePanel() { $('panel').classList.remove('show'); waitKey = null; if (G.wasSpeed !== undefined && G.playing) { setSpeed(G.wasSpeed); G.wasSpeed = undefined; } }
$('panel').addEventListener('click', (e) => { if (e.target === $('panel')) closePanel(); if (e.target.closest('[data-close]')) { SFX.click(); closePanel(); } });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { SFX.click(); show('menu'); }));
function pauseFor() { if (G.wasSpeed === undefined) { G.wasSpeed = G.speed; setSpeed(0); } }

function missionProg(m) {
  const s = G.sim, c = G.counts || {};
  switch (m.t) {
    case 'roads': return s.stats.roads; case 'zoneR': return c.z1 || 0; case 'zoneCI': return Math.min(c.z2 || 0, c.z3 || 0);
    case 'power': return (c.coal || 0) + (c.solar || 0) + (c.wind || 0); case 'water': return (c.pump || 0) + (c.tower || 0);
    case 'pop': return s.pop; case 'happy': return Math.round(s.happy); case 'servPF': return Math.min(c.police || 0, 1) + Math.min(c.fire || 0, 1);
    default: if (m.t.startsWith('b_')) return c[m.t.slice(2)] || 0; return 0;
  }
}
function dailyProg(t) { const d = G.sim.daily; if (!d) return 0; if (t === 'd_pop') return Math.max(0, G.sim.pop - d.pop0); return d.p[t] || 0; }
function openGoals(tab = 'misi') {
  pauseFor(); const s = G.sim; let body = '';
  if (tab === 'misi') body = `<div class="list">${MISSIONS.map((m, k) => { const done = k < s.mission, cur = k === s.mission; const p = cur ? missionProg(m) : 0;
    return `<div class="li ${done ? 'done' : ''} ${cur ? 'got' : ''}"><div class="grow"><b>${done ? '✓ ' : ''}${m.n}</b><small>${cur ? m.h + ` (${fmt(Math.min(p, m.v))}/${fmt(m.v)})` : done ? 'Selesai' : 'Terkunci'}</small></div><span class="rw">+${money(m.$)}</span></div>`; }).join('')}</div>`;
  if (tab === 'harian') { const d = s.daily; body = `<p>Misi harian bertukar setiap hari (ikut tarikh phone anda).</p><div class="list">${d.ids.map((id) => { const m = DAILY[id], p = dailyProg(m.t), done = d.done.includes(id), ok = p >= m.v;
    return `<div class="li ${done ? 'done' : ok ? 'got' : ''}"><div class="grow"><b>${m.n}</b><small>${fmt(Math.min(p, m.v))}/${fmt(m.v)}</small></div>${done ? '<span class="rw">Dituntut</span>' : ok ? `<button data-claim="${id}">Tuntut ${money(m.$)}</button>` : `<span class="rw">+${money(m.$)}</span>`}</div>`; }).join('')}</div>`; }
  if (tab === 'capai') body = `<div class="list">${ACH.map((a) => `<div class="li ${s.ach[a.id] ? 'got' : 'done'}"><div class="grow"><b>${s.ach[a.id] ? '★ ' : ''}${a.n}</b><small>${a.d}</small></div></div>`).join('')}</div>`;
  if (tab === 'pangkat') body = `<p>Matlamat menang: jadikan bandar anda <b>Metropolis</b> (${fmt(WIN_POP)} penduduk).</p><div class="list">${RANKS.map((r) => `<div class="li ${s.pop >= r.p ? 'got' : 'done'}"><div class="grow"><b>${r.n}</b><small>${fmt(r.p)} penduduk</small></div></div>`).join('')}</div>
    <h3>Bangunan dibuka ikut penduduk</h3><div class="list">${BKEYS.filter((k) => BLD[k].unlock).sort((a, b) => BLD[a].unlock - BLD[b].unlock).map((k) => `<div class="li ${s.pop >= BLD[k].unlock ? 'got' : 'done'}"><div class="grow"><b>${BLD[k].n}</b><small>${fmt(BLD[k].unlock)} penduduk</small></div></div>`).join('')}</div>`;
  openPanel(`<h2>Misi & pencapaian</h2><div class="tabs">${[['misi', 'Misi utama'], ['harian', 'Harian'], ['capai', 'Pencapaian'], ['pangkat', 'Pangkat']].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>${body}<div class="row end"><button class="primary" data-close>Tutup</button></div>`);
  if (tab === 'misi') { const cur = $('panelBody').querySelector('.li.got'); if (cur) cur.scrollIntoView({ block: 'center' }); }
  $('panelBody').onclick = (e) => { const t = e.target.closest('[data-tab]'); if (t) { SFX.tab(); openGoals(t.dataset.tab); }
    const c = e.target.closest('[data-claim]'); if (c) { const id = +c.dataset.claim, m = DAILY[id]; if (!s.daily.done.includes(id) && dailyProg(m.t) >= m.v) { s.daily.done.push(id); s.money += m.$; SFX.cash(); toast(`Misi harian selesai: +${money(m.$)}`, 'good'); } openGoals('harian'); } };
}
function openBudget() {
  pauseFor(); const s = G.sim;
  const sl = (k, n) => `<div class="slider"><label>${n}</label><input type="range" min="0" max="20" step="1" value="${s.tax[k]}" data-tax="${k}"><output>${s.tax[k]}%</output></div>`;
  openPanel(`<h2>Bajet & cukai</h2><p>Cukai tinggi = lebih duit tetapi rakyat kurang gembira & permintaan turun.</p>${sl('r', 'Kediaman')}${sl('c', 'Perniagaan')}${sl('i', 'Industri')}
    <h3>Bulan lepas</h3><div class="money"><span>Cukai</span><b>${money(s.inc.tax)}</b><span>Pelancongan</span><b>${money(s.inc.tour)}</b><span>Penyelenggaraan jalan</span><b>-${money(s.exp.road)}</b><span>Perkhidmatan & utiliti</span><b>-${money(s.exp.serv)}</b><span class="tot">Bersih sebulan</span><b class="tot">${money(s.inc.total - s.exp.total)}</b></div>
    <h3>Utiliti</h3><div class="kv"><span>Letrik</span><b>${fmt(s.powUse)} / ${fmt(s.powSup)}</b></div>${meter(s.powSup ? s.powUse / s.powSup : 1)}<div class="kv" style="margin-top:6px"><span>Air</span><b>${fmt(s.watUse)} / ${fmt(s.watSup)}</b></div>${meter(s.watSup ? s.watUse / s.watSup : 1)}
    <p style="font-size:12px">Utiliti mengalir melalui jalan: bangunan mesti disambung ke janakuasa/pam melalui rangkaian jalan yang sama.</p>
    <h3>Kegembiraan ${Math.round(s.happy)}%</h3>${s.hf ? `<div class="kv"><span>Cukai</span><b>${pct(s.hf.fT)}</b><span>Perkhidmatan</span><b>${pct(s.hf.fS)}</b><span>Udara bersih</span><b>${pct(s.hf.fP)}</b><span>Keselamatan</span><b>${pct(s.hf.fC)}</b><span>Pekerjaan</span><b>${pct(s.hf.fE)}</b><span>Utiliti</span><b>${pct(s.hf.fU)}</b><span>Trafik lancar</span><b>${pct(s.hf.fR)}</b></div>` : ''}
    <h3>Sejarah (36 bulan)</h3><canvas class="spark" id="spark"></canvas><p style="font-size:12px"><span style="color:#43c45a">■</span> penduduk &nbsp; <span style="color:#ffc93c">■</span> kas</p>
    <div class="row end"><button class="primary" data-close>Tutup</button></div>`);
  $('panelBody').oninput = (e) => { const r = e.target.closest('[data-tax]'); if (!r) return; s.tax[r.dataset.tax] = +r.value; r.nextElementSibling.textContent = r.value + '%'; };
  const c = $('spark'), w = c.clientWidth, h = c.clientHeight; c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2);
  const H = s.hist; if (H.length > 1) for (const [key, col] of [['p', '#43c45a'], ['m', '#ffc93c']]) { const vs = H.map((v) => v[key]), mn = Math.min(...vs), mx = Math.max(...vs) || 1; x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); vs.forEach((v, k) => { const px = (k / (H.length - 1)) * (w - 4) + 2, py = h - 4 - ((v - mn) / (mx - mn || 1)) * (h - 8); k ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); }
}
const LAYERS = [['util', 'Letrik & air'], ['lv', 'Nilai tanah'], ['poll', 'Pencemaran'], ['crime', 'Jenayah'], ['traf', 'Trafik'], ['fire', 'Liputan bomba'], ['police', 'Liputan polis'], ['health', 'Kesihatan'], ['edu', 'Pendidikan'], ['drain', 'Perlindungan banjir'], ['garb', 'Sampah'], ['sew', 'Kumbahan']];
function openLayers() {
  openPanel(`<h2>Lapisan data</h2><p>Lihat masalah bandar dengan warna. Hijau = baik, merah = buruk.</p><div class="lgrid">${LAYERS.map(([k, n]) => `<button data-layer="${k}" class="${G.view.mode === k ? 'on' : ''}">${n}</button>`).join('')}<button data-layer="">Tutup lapisan</button></div><div class="row end"><button class="primary" data-close>Selesai</button></div>`);
  $('panelBody').onclick = (e) => { const b = e.target.closest('[data-layer]'); if (!b) return; SFX.tab(); setLayer(b.dataset.layer || null); closePanel(); };
}
function layerStat(m, s) {
  if (m === 'util') return `Letrik ${Math.round(s.powUse)}/${Math.round(s.powSup)} · Air ${Math.round(s.watUse)}/${Math.round(s.watSup)}`;
  let n = 0, ok = 0, ab = 0, up = 0; for (let i = 0; i < N * N; i++) { if (s.kind[i] !== K.ZONE || !s.lvl[i]) continue; n++; if (s.isAband(i)) ab++; if (s.upgReady(i)) up++; if (s.cov[m] && s.cov[m][i] > 0.05) ok++; }
  return s.cov[m] ? `Diliputi ${ok}/${n} bangunan${up ? ' · Sedia naik taraf ' + up : ''}${ab ? ' · Terbiar ' + ab : ''}` : (ab ? `Terbiar ${ab}` : '');
}
function setLayer(m) { G.view.setMode(m); $('layerTag').classList.toggle('hidden', !m); if (m) { const k = LAYERS.findIndex((l) => l[0] === m); $('layerTag').innerHTML = `<button id="lp">◀</button><div><b>${LAYERS[k][1]}</b><small id="lst">${layerStat(m, G.sim)}</small><small><i style="color:#7fd66b">■</i> Diliputi &nbsp;<i style="color:#e0584c">■</i> Tiada liputan</small></div><button id="ln">▶</button><button id="lx">Tutup</button>`; $('lp').onclick = () => setLayer(LAYERS[(k + LAYERS.length - 1) % LAYERS.length][0]); $('ln').onclick = () => setLayer(LAYERS[(k + 1) % LAYERS.length][0]); } const lx = $('lx'); if (lx) lx.onclick = () => setLayer(null); }
setInterval(() => { const e = $('lst'); if (e && G.view && G.view.mode) e.textContent = layerStat(G.view.mode, G.sim); }, 1000);
$('bHap').parentElement.onclick = () => { SFX.click(); const s = G.sim; openPanel(`<h2>Kebahagiaan ${Math.round(s.happy)}%</h2><p>Faktor yang mempengaruhi kegembiraan warga.</p>${s.happyBreakdown().map(([n, v]) => `<div class="pol"><div class="grow"><b>${n}</b><div class="meter"><i style="width:${Math.round(v * 100)}%;background:${v > 0.7 ? '#3fbf5a' : v > 0.4 ? '#f5a623' : '#e5534b'}"></i></div></div><b>${Math.round(v * 100)}%</b></div>`).join('')}<div class="row end"><button data-close>Tutup</button></div>`); };

function openPause() {
  pauseFor();
  openPanel(`<h2>Menu</h2><div class="list"><button class="primary" data-p="resume">Sambung main</button><button class="ghost" data-p="save">Simpan sekarang</button><button class="ghost" data-p="cities">Bandar saya & kawan</button><button class="ghost" data-p="settings">Tetapan</button><button class="ghost" data-p="help">Cara bermain</button><button class="ghost" data-p="exit">Simpan & keluar ke menu</button></div>`);
  $('panelBody').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; SFX.click(); const p = b.dataset.p;
    if (p === 'resume') closePanel(); if (p === 'save') { doSave(); toast('Bandar disimpan', 'good'); } if (p === 'settings') openSettings(); if (p === 'cities') openCities(); if (p === 'help') openHelp(); if (p === 'exit') { doSave(); closePanel(); goMenu(); } };
}
function openHelp() {
  openPanel(`<h2>Cara bermain</h2>
    <h3>Asas bandar</h3><p>1) Bina <b>jalan</b>. 2) Zonkan <b>Kediaman (R)</b>, <b>Perniagaan (C)</b> & <b>Industri (I)</b> di tepi jalan. 3) Bina <b>janakuasa</b> & <b>sumber air</b> yang disambung ke jalan yang sama. Bangunan akan tumbuh sendiri bila ada permintaan (bar R/C/I di atas).</p>
    <p>Bangunan naik tahap bila nilai tanah tinggi (taman, perkhidmatan, kurang pencemaran) dan ada pendidikan. Kegembiraan rendah membuat rakyat pindah.</p>
    <h3>Bencana</h3><p>Kebakaran dipadam automatik dalam liputan Balai Bomba (atau ketik bangunan → Padam api). Ribut boleh membanjiri kawasan rendah tepi air — Stesen Pam Banjir melindunginya. Bencana boleh dimatikan di Tetapan.</p>
    <h3>Kawalan phone</h3><p>Satu jari: gerak peta (alat Lihat) atau lukis jalan/zon. Dua jari: cubit untuk zum, pusing untuk putar, seret untuk gerak. Butang bulat di kanan: putar, zum & sudut 3D.</p>
    <h3>Kawalan PC</h3><p>Seret kiri: gerak/lukis · Seret kanan: putar & condong · Roda tetikus: zum · Seret tengah: gerak · ${['up', 'left', 'down', 'right'].map((a) => ST.keys[a][0].replace('Key', '')).join('')}: gerak · ${ST.keys.rotL[0].replace('Key', '')}/${ST.keys.rotR[0].replace('Key', '')}: putar · ${ST.keys.pause[0]}: jeda. Kekunci boleh ditukar di Tetapan.</p>
    <div class="row end"><button class="primary" data-close>Faham</button></div>`);
}
const keyLabel = (c) => !c ? '—' : c.replace('Key', '').replace('Digit', '').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→');
function seg(name, val, opts) { return `<div class="seg" data-set="${name}">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(ST[name]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`; }
function openSettings(tab = 'umum') {
  let body = '';
  if (tab === 'umum') body = `<div class="set"><span>Muzik</span>${seg('music', ST.music, [[true, 'ON'], [false, 'OFF']])}</div><div class="slider"><label>Kelantangan muzik</label><input type="range" min="0" max="1" step="0.05" value="${ST.musicVol}" data-vol="musicVol"><output>${Math.round(ST.musicVol * 100)}</output></div>
    <div class="set"><span>Bunyi & ambien</span>${seg('sound', ST.sound, [[true, 'ON'], [false, 'OFF']])}</div><div class="slider"><label>Kelantangan bunyi</label><input type="range" min="0" max="1" step="0.05" value="${ST.sfxVol}" data-vol="sfxVol"><output>${Math.round(ST.sfxVol * 100)}</output></div>
    <div class="set"><span>Grafik</span>${seg('quality', ST.quality, [['auto', 'Auto'], ['high', 'Tinggi'], ['low', 'Rendah']])}</div>
    <div class="set"><span>Songsangkan putaran 2 jari</span>${seg('invertRot', ST.invertRot, [[false, 'Biasa'], [true, 'Songsang']])}</div>
    <div class="set"><span>Butang kawalan skrin</span>${seg('touchCtl', ST.touchCtl, [['auto', 'Auto'], ['on', 'ON'], ['off', 'OFF']])}</div>
    <div class="set"><span>Siang & malam</span>${seg('dayNight', ST.dayNight, [['auto', 'Kitaran'], ['day', 'Siang'], ['night', 'Malam']])}</div>
    <div class="set"><span>Bencana (api, banjir)</span>${seg('disasters', ST.disasters, [[true, 'ON'], [false, 'OFF']])}</div>
    <div class="set"><span>Ikon masalah atas bangunan</span>${seg('icons', ST.icons, [[true, 'ON'], [false, 'OFF']])}</div>
    <div class="set"><span>Bilangan kereta</span>${seg('cars', ST.cars, [['few', 'Sedikit'], ['normal', 'Biasa'], ['many', 'Banyak']])}</div>
    <div class="set"><span>Pasang game di phone</span><button class="btn" id="sInstall">Pasang</button></div>`;
  else body = `<p>Ketik butang, kemudian tekan kekunci baharu (Esc = kosongkan).</p><div class="keys">${ACTIONS.map(([a, n]) => `<span>${n}</span>${[0, 1].map((k) => `<button data-key="${a}" data-slot="${k}" class="${waitKey && waitKey[0] === a && waitKey[1] === k ? 'wait' : ''}">${waitKey && waitKey[0] === a && waitKey[1] === k ? 'Tekan…' : keyLabel(ST.keys[a][k])}</button>`).join('')}`).join('')}</div><div class="row"><button class="btn" id="kReset">Set semula lalai</button></div>`;
  openPanel(`<h2>Tetapan</h2><div class="tabs"><button data-tab="umum" class="${tab === 'umum' ? 'on' : ''}">Umum</button><button data-tab="keys" class="${tab === 'keys' ? 'on' : ''}">Kekunci PC</button></div>${body}<div class="row end"><button class="primary" data-close>Selesai</button></div>`);
  const pb = $('panelBody');
  pb.onclick = (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { SFX.tab(); openSettings(t.dataset.tab); return; }
    const sb = e.target.closest('.seg button'); if (sb) { const name = sb.parentElement.dataset.set; let v = sb.dataset.v; v = v === 'true' ? true : v === 'false' ? false : v; ST[name] = v; saveSet(ST); applySettings(name); SFX.click(); openSettings('umum'); return; }
    const kb = e.target.closest('[data-key]'); if (kb) { waitKey = [kb.dataset.key, +kb.dataset.slot]; openSettings('keys'); return; }
    if (e.target.id === 'kReset') { ST.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); saveSet(ST); openSettings('keys'); }
    if (e.target.id === 'sInstall') openInstall();
  };
  pb.oninput = (e) => { const r = e.target.closest('[data-vol]'); if (!r) return; ST[r.dataset.vol] = +r.value; r.nextElementSibling.textContent = Math.round(r.value * 100); saveSet(ST); applySettings('vol'); };
}
function applySettings(name) {
  setAudio({ sound: ST.sound, music: ST.music, musicVol: ST.musicVol, sfxVol: ST.sfxVol }); $('qMusic').checked = ST.music; $('qSound').checked = ST.sound;
  document.body.classList.toggle('touchui', ST.touchCtl === 'on' || (ST.touchCtl === 'auto' && isTouch));
  if (name === 'quality') { if (ST.quality === 'low') setQuality('low'); else if (ST.quality === 'high' || quality === 'low') setQuality('high'); lowT = 0; }
  if (name === 'disasters' && G.sim) G.sim.disasters = ST.disasters;
  if (name === 'icons' && G.view) G.view.setIconsVisible(ST.icons && !G.demo);
  if (name === 'cars' && G.traffic) G.traffic.setCap(carCap());
}
// pemasangan PWA
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
function openInstall() {
  if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => (deferred = null)); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  openPanel(`<h2>Pasang di phone</h2>${inPreview() ? `<p>Pratonton Claude tidak membenarkan pemasangan. Buka alamat ini di pelayar phone dahulu:</p><p><code>${PAGES_URL}</code></p>` : ''}
    <h3>${ios ? 'iPhone / iPad (Safari)' : 'Android (Chrome)'}</h3><p>${ios ? 'Ketik butang Kongsi (kotak dengan anak panah) → <b>Add to Home Screen</b> → Add.' : 'Ketik menu ⋮ di atas kanan → <b>Install app</b> / <b>Add to Home screen</b>.'}</p>
    <h3>${ios ? 'Android (Chrome)' : 'iPhone / iPad (Safari)'}</h3><p>${ios ? 'Menu ⋮ → Install app.' : 'Butang Kongsi → Add to Home Screen.'}</p>
    <p>Selepas dipasang, game dibuka skrin penuh tanpa bar pelayar dan boleh dimain offline. Progres disimpan dalam phone anda.</p><div class="row end"><button class="primary" data-close>OK</button></div>`);
}

// ---------- Slot bandar, kongsi & kawan ----------
const fmtDate = (t) => new Date(t).toLocaleString('ms-MY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function currentData() { const d = G.sim.serialize(); d.popSave = G.sim.pop; d.cam = { x: cam.tx, z: cam.tz, d: cam.tdist, y: cam.tyaw, p: cam.tpitch }; d.tod = G.tod; return d; }
function openCities(msg = '') {
  const slots = listSlots(), fr = listFriends(); const inGame = G.playing && !G.visit;
  openPanel(`<h2>Bandar saya</h2>${msg ? `<p>${msg}</p>` : ''}${inGame ? `<div class="slot"><b>Sedang dimain: ${esc(G.slot.name)}</b><div class="btns"><button data-do="shareNow">Kongsi bandar ini</button><button data-do="saveNow">Simpan sekarang</button></div></div>` : ''}
    ${slots.length ? slots.map((x) => { const m = MAPS.find((q) => q.id === x.mapId); return `<div class="slot"><b>${esc(x.name)}</b><small>${m ? m.n : x.mapId} · ${fmt(x.pop)} penduduk · Tahun ${1 + Math.floor(x.month / 12)}${x.sandbox ? ' · Sandbox' : ''} · ${fmtDate(x.savedAt)}</small><div class="btns"><button class="primary" data-slot="${x.id}" data-do="play">Main</button><button data-slot="${x.id}" data-do="share">Kongsi</button><button data-slot="${x.id}" data-do="rename">Nama</button><button data-slot="${x.id}" data-do="del">Padam</button></div></div>`; }).join('') : '<p>Belum ada bandar disimpan. Tekan "Bandar baru" untuk mula. Setiap bandar mendapat slot sendiri, jadi anda boleh ada banyak bandar pada peta yang sama.</p>'}
    <h3>Lawat bandar kawan</h3><ol style="font-size:13px;margin:6px 0 10px 18px;line-height:1.5"><li>Kawan buka bandarnya → <b>Kongsi</b> → tekan <b>Hantar fail</b> (disyorkan) atau salin kod.</li><li>Anda: tekan <b>Import fail</b>, atau tampal kod di kotak bawah → <b>Lawat terus</b>.</li><li>Anda boleh jalan-jalan dalam bandarnya (lihat sahaja, tak boleh ubah). Tekan <b>Simpan salinan</b> kalau mahu simpan.</li></ol><p style="font-size:12px;opacity:.8">Ini salinan bandar pada masa dikongsi, bukan main serentak dalam talian.</p>
    ${fr.map((f) => `<div class="slot"><b>${esc(f.name)}</b><div class="btns"><button class="primary" data-f="${esc(f.name)}" data-do="visit">Lawat</button><button data-f="${esc(f.name)}" data-do="funf">Buang</button></div></div>`).join('')}
    <input type="text" id="fName" placeholder="Nama kawan" maxlength="20"><textarea class="code" id="fCode" placeholder="Tampal kod bandar kawan (bermula BS1.…)"></textarea>
    <div class="row end"><button data-do="import">Import fail</button><button data-do="addF">Tambah kawan</button><button data-do="visitCode">Lawat terus</button><button class="primary" data-close>Tutup</button></div>`);
  $('panelBody').onclick = async (e) => { const b = e.target.closest('[data-do]'); if (!b) return; SFX.click(); const d = b.dataset.do, id = b.dataset.slot;
    try {
      if (d === 'play') { const sv = loadSlot(id), m = sv && MAPS.find((q) => q.id === (sv.mapId || sv.map)); if (m) startGame(m, sv, { id, name: sv.name }); }
      else if (d === 'del') { if (confirm('Padam bandar ini? Tidak boleh dipulihkan.')) { delSlot(id); if (ST.lastSlot === id) { ST.lastSlot = null; saveSet(ST); } refreshMenu(); openCities('Dipadam.'); } }
      else if (d === 'rename') { const n = prompt('Nama baharu bandar:', loadSlot(id).name); if (n && n.trim()) { renameSlot(id, n.trim().slice(0, 24)); if (G.slot && G.slot.id === id) G.slot.name = n.trim().slice(0, 24); refreshMenu(); openCities(); } }
      else if (d === 'share') shareCity(loadSlot(id), loadSlot(id).name);
      else if (d === 'shareNow') shareCity(currentData(), G.slot.name);
      else if (d === 'saveNow') { doSave(); openCities('Disimpan.'); }
      else if (d === 'addF') { const n = $('fName').value.trim(), c = $('fCode').value.trim(); if (!n || !c) { toast('Isi nama dan kod', 'bad'); return; } const dd = await decodeCity(c); addFriend(n, c); openCities(`Kawan "${esc(n)}" ditambah (${esc(dd.name || 'bandar')}).`); }
      else if (d === 'visit') { const f = listFriends().find((x) => x.name === b.dataset.f); if (f) startVisit(await decodeCity(f.code), f.name); }
      else if (d === 'funf') { delFriend(b.dataset.f); openCities(); }
      else if (d === 'visitCode') { const c = $('fCode').value.trim(); if (!c) { toast('Tampal kod dahulu', 'bad'); return; } startVisit(await decodeCity(c), $('fName').value.trim() || 'Kawan'); }
      else if (d === 'import') $('impFile').click();
    } catch (err) { SFX.error(); toast(err.message || 'Kod tidak sah', 'bad'); }
  };
}
$('impFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const t = await f.text(); const d = await decodeCity(t); startVisit(d, d.owner || f.name.replace(/\.\w+$/, '')); } catch (err) { toast(err.message || 'Fail tidak sah', 'bad'); } };
async function shareCity(d, name) {
  d = Object.assign({}, d, { name }); const code = await encodeCity(d, ST.friendName || name), fname = (name.replace(/[^\w -]/g, '').trim() || 'bandar') + '.bandar.txt';
  const file = new File([code], fname, { type: 'text/plain' }), canFile = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  openPanel(`<h2>Kongsi "${esc(name)}"</h2><p>Cara paling mudah: tekan <b>Hantar fail</b>, pilih WhatsApp/Telegram. Kawan buka game → Bandar saya → <b>Import fail</b> → pilih fail itu.</p>
    <div class="row end"><button class="primary" id="shFile">${canFile ? 'Hantar fail' : 'Muat turun fail'}</button></div>
    <details style="margin-top:10px"><summary>Atau guna kod teks (${fmt(code.length)} aksara — panjang)</summary><textarea class="code" id="shareCode" readonly>${code}</textarea><div class="row end"><button id="shCopy">Salin kod</button></div></details>
    <div class="row end"><button data-close>Tutup</button></div>`);
  $('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Kod disalin', 'good'); } catch (e) { $('shareCode').select(); document.execCommand('copy'); toast('Kod disalin', 'good'); } };
  $('shFile').onclick = async () => { if (canFile) { try { await navigator.share({ files: [file], title: 'Bandar Sim 3D', text: `Lawat bandar "${name}" saya di Bandar Sim 3D` }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = fname; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Fail dimuat turun', 'good'); };
}
function startVisit(d, who) {
  const m = MAPS.find((q) => q.id === d.map); if (!m) throw new Error('Peta tidak dikenali');
  closePanel(); show(null); G.visitData = d; startGame(m, d, { id: null, name: who }, { visit: true }); $('vName').textContent = `Melawat: ${who}`;
}
$('vBack').onclick = () => { SFX.click(); goMenu(); };
$('vCopy').onclick = () => { SFX.click(); const d = G.visitData; if (!d) return; const m = MAPS.find((q) => q.id === d.map); const id = newSlotId(); const c = Object.assign({}, d); delete c.owner; saveSlot(id, ($('vName').textContent.replace('Melawat: ', '') + ' (salinan)').slice(0, 24), c); toast('Salinan disimpan di Bandar saya', 'good'); };
$('bCities').onclick = () => { initAudio(); SFX.click(); openCities(); };

// ---------- Skrin ----------
function show(id) { for (const s of ['menu', 'newgame']) $(s).classList.toggle('show', s === id); }
let pickMap = 0;
function openNew() {
  show('newgame');
  $('maps').innerHTML = MAPS.map((m, k) => { const n = listSlots().filter((x) => x.mapId === m.id).length; return `<button class="map ${k === pickMap ? 'on' : ''}" data-m="${k}"><canvas width="${E}" height="${E}" id="mp${k}"></canvas><b>${m.n}</b><span>${m.d}</span>${n ? `<em>${n} bandar disimpan pada peta ini</em>` : ''}</button>`; }).join('');
  MAPS.forEach((m, k) => { const g = generateMap(m), x = $('mp' + k).getContext('2d'), img = x.createImageData(E, E); const col = [[106, 168, 79], [30, 120, 160], [120, 112, 90], [232, 213, 158]];
    for (let i = 0; i < E * E; i++) { const ex = i % E, ez = (i / E) | 0, inG = ex >= B && ez >= B && ex < B + N && ez < B + N; let c = col[g.terr[i]]; if (g.tree[i] && g.terr[i] !== 1) c = [70, 130, 60]; const f = inG ? 1 : 0.6; img.data.set([c[0] * f, c[1] * f, c[2] * f, 255], i * 4); }
    x.putImageData(img, 0, 0); x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(B + 0.5, B + 0.5, N - 1, N - 1); });
  $('maps').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; SFX.click(); pickMap = +b.dataset.m; for (const c of $('maps').children) c.classList.toggle('on', +c.dataset.m === pickMap); };
}
$('bNew').onclick = () => { initAudio(); SFX.click(); openNew(); };
$('bStart').onclick = () => { SFX.click(); const m = MAPS[pickMap]; const nm = ($('nName').value.trim() || 'Bandar ' + m.n).slice(0, 24); startGame(m, null, { id: newSlotId(), name: nm }, { sandbox: $('nSand').checked, bi: $('nBi').checked }); };
$('bCollectAll').onclick = () => { const r = G.sim.biCollectAll(); if (!r.n) toast('Tiada cukai untuk dikutip lagi', 'bad'); };
$('bContinue').onclick = () => { initAudio(); SFX.click(); const id = lastSlotId(), sv = id && loadSlot(id), m = sv && MAPS.find((x) => x.id === (sv.mapId || sv.map)); if (sv && m) startGame(m, sv, { id, name: sv.name }); };
const lastSlotId = () => { const l = listSlots(); return l.find((x) => x.id === ST.lastSlot) ? ST.lastSlot : l[0] && l[0].id; };
$('bSettings').onclick = () => { initAudio(); SFX.click(); openSettings(); };
$('bInstall').onclick = () => { SFX.click(); openInstall(); };
$('qMusic').onchange = (e) => { initAudio(); ST.music = e.target.checked; saveSet(ST); applySettings(); };
$('qSound').onchange = (e) => { initAudio(); ST.sound = e.target.checked; saveSet(ST); applySettings(); };
$('bGoals').onclick = () => { SFX.click(); openGoals(); }; $('goal').onclick = () => { SFX.click(); openGoals(); };
$('bBudget').onclick = () => { SFX.click(); openBudget(); }; $('bLayers').onclick = () => { SFX.click(); openLayers(); }; $('bPause').onclick = () => { SFX.click(); openPause(); };
document.querySelectorAll('.speed button').forEach((b) => (b.onclick = () => { SFX.click(); setSpeed(+b.dataset.sp); }));
function setSpeed(v) { if (v) G.lastSpeed = v; G.speed = v; document.querySelectorAll('.speed button').forEach((b) => b.classList.toggle('on', +b.dataset.sp === v)); }

function startGame(map, save, slot = {}, opts = {}) {
  show(null); closePanel(); endPhoto(); loadWorld(map, save, false); G.playing = true; G.visit = !!opts.visit; G.undo = []; G.slot = { id: slot.id || (G.visit ? null : newSlotId()), name: slot.name || 'Bandar ' + map.n };
  document.body.classList.toggle('visiting', G.visit); $('visitBar').classList.toggle('hidden', !G.visit);
  if (!G.visit) { ST.lastMap = map.id; ST.lastSlot = G.slot.id; saveSet(ST); }
  if (!save && opts.sandbox) { G.sim.sandbox = true; G.sim.money = 999999999; }
  if (!save && opts.bi) { G.sim.bi = true; G.sim.stoCap = 30; G.sim.covDirty = true; G.sim.money = G.sim.sandbox ? G.sim.money : 25700; }
  $('hud').classList.remove('hidden'); setTool(null); openCat = null; renderSub(); setLayer(null); closeInfo(); setSpeed(1);
  cam.tx = cam.tz = 0; cam.tdist = 30; cam.tpitch = 0.9; cam.tyaw = 0.75; if (!save) { const c = N / 2; let best = null;
    for (let r = 0; r < 20 && !best; r++) for (let z = c - r; z <= c + r && !best; z++) for (let x = c - r; x <= c + r; x++) if (G.sim.buildable(z * N + x)) { best = [x, z]; break; } if (best) { cam.tx = best[0] - N / 2; cam.tz = best[1] - N / 2; } }
  if (!save) setTimeout(() => toast('Selamat datang, Datuk Bandar! Mula dengan membina jalan.', 'good'), 400);
  if (save && save.cam) { cam.tx = save.cam.x; cam.tz = save.cam.z; cam.tdist = save.cam.d; cam.tyaw = save.cam.y; cam.tpitch = save.cam.p; }
  G.tod = save && save.tod !== undefined ? save.tod : 0.31;
  if (save && !G.visit && save.savedAt) offlineCatchUp(G.sim, save.savedAt);
  G.saveT = 0; updateHUD(); checkGoals(); updateUndoBtn(); if (!save && G.slot.id) doSave();
}
// Kemajuan luar talian: bandar terus membangun semasa anda tiada (1 jam sebenar ≈ 18 bulan permainan, maks 60 bulan; tanpa bencana)
function offlineCatchUp(sm, savedAt) {
  const away = (Date.now() - savedAt) / 1000; if (away < 120 || sm.sandbox === undefined) return; const gs = Math.min(away * 0.05, 600), p0 = sm.pop, m0 = sm.money, mo0 = sm.month;
  sm.disasters = false; sm.weather = 'clear'; sm.storm = false; sm.wT = 1e9; for (let t = 0; t < gs; t += 0.5) sm.step(0.5);
  sm.disasters = ST.disasters; sm.wT = 20; sm.events.length = 0; sm.dirty.forEach((i) => i); sm.netDirty = true; sm.covDirty = true; sm.utilDirty = true;
  const dm = sm.month - mo0, hrs = away / 3600; if (dm > 0) setTimeout(() => toast(`Semasa anda tiada (${hrs >= 1 ? hrs.toFixed(1) + ' jam' : Math.round(away / 60) + ' minit'}): ${dm} bulan berlalu, penduduk ${sm.pop >= p0 ? '+' : ''}${fmt(sm.pop - p0)}, duit ${sm.money - m0 >= 0 ? '+' : ''}${money(sm.money - m0)}`, 'good'), 900);
}
function goMenu() { if (G.playing && !G.visit) doSave(); G.playing = false; G.visit = false; document.body.classList.remove('visiting'); $('visitBar').classList.add('hidden'); endPhoto();  $('hud').classList.add('hidden'); closeInfo(); loadWorld(MAPS[0], null, true); show('menu'); refreshMenu(); }
function refreshMenu() { const id = lastSlotId(), l = listSlots().find((x) => x.id === id); $('bContinue').classList.toggle('hidden', !l); if (l) $('bContinue').textContent = `Sambung: ${l.name}`; }
function doSave() { if (!G.playing || !G.sim || G.visit || !G.slot || !G.slot.id) return; if (!saveSlot(G.slot.id, G.slot.name, currentData())) toast('Simpanan gagal (storan penuh?)', 'bad'); }
addEventListener('visibilitychange', () => { if (document.hidden) doSave(); });
addEventListener('pagehide', doSave);

// ---------- Notis ----------
function toast(msg, kind = '') { const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; $('toasts').prepend(t); while ($('toasts').children.length > 3) $('toasts').lastChild.remove(); setTimeout(() => t.remove(), 3600); }
function flushEvents() {
  const s = G.sim; if (!s) return;
  for (const ev of s.events.splice(0)) {
    if (G.demo) continue;
    if (ev.type === 'toast') { toast(ev.msg, ev.bad ? 'bad' : ''); if (ev.bad) SFX.error(); }
    if (ev.type === 'fire') { toast('Kebakaran! Ketik bangunan untuk padam, atau bina Balai Bomba.', 'bad'); SFX.fire(); }
    if (ev.type === 'burnt') toast('Sebuah bangunan musnah terbakar.', 'bad');
    if (ev.type === 'flood') toast(`Banjir! ${ev.n} bangunan terjejas.`, 'bad');
    if (ev.type === 'ach') grantAch(ev.id);
    if (ev.type === 'levelup') { toast(`Naik Level ${ev.lv}! Hadiah ${money(500 * ev.lv)}`, 'good'); SFX.mission(); }
    if (ev.type === 'coin') { G.coinFx = (G.coinFx || 0) + ev.v; clearTimeout(G.coinT); G.coinT = setTimeout(() => { toast('+' + money(G.coinFx) + ' cukai', 'good'); G.coinFx = 0; }, 250); SFX.cash(); }
  }
}
function grantAch(id) { const s = G.sim; if (s.ach[id]) return; s.ach[id] = 1; const a = ACH.find((x) => x.id === id); toast(`Pencapaian: ${a.n}!`, 'good'); SFX.mission(); }

// ---------- HUD & misi ----------
function counts() {
  const s = G.sim, c = { z1: 0, z2: 0, z3: 0 };
  for (let i = 0; i < N * N; i++) { if (s.kind[i] === K.ZONE) c['z' + s.zone[i]]++; if (s.kind[i] === K.BLD && s.own[i] === i) { const k = BKEYS[s.bld[i] - 1]; c[k] = (c[k] || 0) + 1; } }
  G.counts = c; return c;
}
// Pemberitahu bila penduduk terhenti padahal ada zon rumah kosong (sebab ditunjuk jelas)
let stallPop = -1, stallMonth = 0, stallToastAt = -99;
function stallCheck() { const sm = G.sim; if (G.visit || !sm || sm.month - stallMonth < 4) return; stallMonth = sm.month;
  const moved = stallPop < 0 || Math.abs(sm.pop - stallPop) > Math.max(30, sm.pop * 0.01); stallPop = sm.pop; if (moved || sm.month - stallToastAt < 24 || sm.pop < 500) return;
  let empty = 0; for (let i = 0; i < N * N; i++) if (sm.kind[i] === K.ZONE && sm.zone[i] === 1 && !sm.lvl[i]) empty++; if (empty < 6) return;
  const why = stallWhy(1); if (/^Menunggu/.test(why)) return; stallToastAt = sm.month; toast('Penduduk terhenti: ' + why, 'bad'); }
function checkGoals() {
  const s = G.sim; counts();
  const m = MISSIONS[s.mission];
  if (m) { const p = missionProg(m); if (p >= m.v) { s.money += m.$; s.mission++; SFX.mission(); toast(`Misi selesai: ${m.n} (+${money(m.$)})`, 'good'); } }
  const nm = MISSIONS[s.mission];
  if (nm) { const p = missionProg(nm); $('gName').textContent = nm.n; $('gHint').textContent = nm.h; $('gBar').style.width = pct(p / nm.v); } else { $('gName').textContent = 'Semua misi selesai!'; $('gHint').textContent = 'Teruskan membina bandar impian anda.'; $('gBar').style.width = '100%'; }
  const c = G.counts, A = (id, cond) => { if (cond) grantAch(id); };
  A('first_road', s.stats.roads > 0); A('pop1k', s.pop >= 1000); A('pop10k', s.pop >= 10000); A('pop50k', s.pop >= 50000); A('metro', s.pop >= WIN_POP); A('rich', s.money >= 1e6);
  A('green', s.pop >= 2000 && s.powSup > 0 && !c.coal); A('happy90', s.pop >= 1000 && s.happy >= 90); A('firefighter', s.stats.firesOut >= 10); A('tower3', (s.n3 || 0) >= 20); A('landmarks', c.clock && c.stadium && c.tvt && c.ferris);
  if (s.pop >= WIN_POP && !s.won) { s.won = true; pauseFor(); openPanel(`<div class="win"><h2>Tahniah!</h2><p>${G.map.n} kini sebuah <b>Metropolis</b> dengan ${fmt(s.pop)} penduduk. Anda menang!</p><p>Anda boleh terus membina tanpa had.</p><div class="row end" style="justify-content:center"><button class="primary" data-close>Teruskan membina</button></div></div>`); SFX.mission(); }
  for (const k of BKEYS) { const u = BLD[k].unlock; if (u && G.lastPop < u && s.pop >= u && !s.bi) toast(`Dibuka: ${BLD[k].n}`, 'good'); }
  G.lastPop = s.pop;
  const d = s.daily; const claim = d && d.ids.some((id) => !d.done.includes(id) && dailyProg(DAILY[id].t) >= DAILY[id].v); $('goalDot').classList.toggle('hidden', !claim);
  const sig = BKEYS.filter((k) => BLD[k].unlock <= s.prog).length; if (openCat && sig !== G.unlockSig) renderSub(); G.unlockSig = sig;
}
let lastMoney = 0, biT = 0;
function biHud(s) {
  document.body.classList.toggle('bi', !!s.bi && !G.visit); if (!s.bi) return;
  $('bRing').style.setProperty('--p', Math.min(100, s.xp / s.xpNeed() * 100)); $('bLv').textContent = s.plv;
  $('bPop').textContent = fmt(s.pop); const hp = Math.round(s.happy); $('bHap').textContent = hp + '%'; $('bFace').textContent = hp > 85 ? '😄' : hp > 65 ? '🙂' : hp > 45 ? '😐' : '😠';
  $('bHap').style.color = hp > 85 ? '#7ed321' : hp > 65 ? '#b8d92e' : hp > 45 ? '#f5a623' : '#ff6b6b';
  const st = s.stored(), cp = s.stoCap; $('bSto').textContent = st + '/' + cp; $('bStoP').className = 'pill' + (st >= cp ? ' full' : st >= cp * 0.9 ? ' warn' : '');
  $('bMoney').textContent = s.sandbox ? '∞' : fmt(Math.floor(s.money)); $('bCash').textContent = fmt(s.cash); $('bKeys').textContent = s.keys;
  if (performance.now() - biT < 1000) return; biT = performance.now();
  let res = 0, com = 0, fac = 0; for (let i = 0; i < N * N; i++) { if (s.kind[i] === K.ZONE && s.zone[i] === 1 && s.biReady(i)) res++; else if (s.kind[i] === K.BLD && s.own[i] === i) { const pk = s.prodKind(i); if (pk) { const n = s.readyCount(i); if (pk.prod === 'factory') fac += n; else com += n; } } }
  const set = (d, n) => { const e = document.querySelector(`#bDock [data-d=${d}] .bdg`); e.textContent = n; e.classList.toggle('hidden', !n); }; set('res', res); set('com', com); set('fac', fac);
  let rdy = 0; for (let i = 0; i < N * N; i++) if (s.kind[i] === K.ZONE && s.biReady(i)) rdy++; $('bbColN').textContent = rdy; $('bbColN').classList.toggle('hidden', !rdy);
  const tips = advise(s, counts()).filter((t) => t.lv !== 'info').length; $('bbInN').textContent = tips; $('bbInN').classList.toggle('hidden', !tips);
  for (const b of $('bDock').children) b.classList.toggle('on', (b.dataset.d === 'road' && (tool.t === 'road' || openCat === 'road')) || (b.dataset.d === 'res' && tool.t === 'zone' && tool.zone === 1) || (b.dataset.d === 'fac' && tool.t === 'zone' && tool.zone === 3) || (b.dataset.d === 'com' && openCat === 'prod') || (b.dataset.d === 'svc' && openCat === 'svc') || (b.dataset.d === 'spc' && openCat === 'spc'));
}
$('bDock').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; SFX.tab(); closeInfo(); const d = b.dataset.d;
  if (d === 'road') pickCat('road'); else if (d === 'res') { openCat = null; renderSub(); setTool('zone', 1); toast('Zon Kediaman — seret untuk zon, kemudian ketik petak untuk Bina'); } else if (d === 'fac') { openCat = null; renderSub(); setTool('zone', 3); toast('Zon Industri — seret untuk zon, kemudian ketik petak untuk Bina'); } else pickCat(d === 'com' ? 'prod' : d); };
$('bBadge').onclick = () => { SFX.click(); const s = G.sim; const nx = BKEYS.filter((k) => BLD[k].unlock <= s.plv * 450 + 50 && BLD[k].unlock > s.prog).map((k) => BLD[k].n); toast(`Level ${s.plv} · ${LV_TITLES[Math.min(14, s.plv)]} — XP ${Math.floor(s.xp)}/${s.xpNeed()}` + (nx.length ? ' · Level depan: ' + nx.slice(0, 3).join(', ') : '')); };
$('bbCol').onclick = () => { SFX.click(); const r = G.sim.biCollectAll(); if (!r.n) toast('Tiada cukai untuk dikutip lagi', 'bad'); };
$('bbSet').onclick = () => { SFX.click(); $('bPause').click(); }; $('bbNb').onclick = () => { SFX.click(); openCities(); }; $('bbIn').onclick = () => { SFX.click(); openCity('tip'); };
$('bKeys').parentElement.onclick = () => { const err = G.sim.keyStorage(); SFX.click(); toast(err || 'Kunci Emas → +10 stor kekal', err ? 'bad' : 'good'); };
$('bStoP').onclick = () => { SFX.click(); openCity('stor'); }; $('bMoneyP').onclick = () => { SFX.click(); openBudget(); }; $('bCashP').onclick = () => toast('SimCash diperoleh daripada Pencapaian (Rumah Datuk Bandar — Fasa 4)');
function updateHUD() {
  const s = G.sim; if (!s) return;
  let r = RANKS[0]; for (const x of RANKS) if (s.pop >= x.p) r = x;
  $('hRank').textContent = r.n; $('hDate').textContent = `${MONTHS[s.month % 12]} Tahun ${1 + Math.floor(s.month / 12)}`;
  biHud(s);
  $('hBi').classList.toggle('hidden', !s.bi); if (s.bi) { $('hLv').textContent = s.plv; $('hXp').style.width = Math.min(100, s.xp / s.xpNeed() * 100) + '%'; }
  $('hMoney').textContent = s.sandbox ? '∞ Sandbox' : money(s.money); $('hPop').textContent = fmt(s.pop);
  const net = s.inc.total - s.exp.total; $('hDelta').textContent = s.month ? (net >= 0 ? '+' : '') + fmt(net) : ''; $('hDelta').className = 'delta ' + (net >= 0 ? 'up' : 'dn');
  $('hHappy').style.width = Math.round(s.happy) + '%'; $('hHappy').style.background = s.happy > 65 ? '#43c45a' : s.happy > 40 ? '#f2b134' : '#ff5a4a';
  for (const [id, v] of [['dR', s.demand.r], ['dC', s.demand.c], ['dI', s.demand.i]]) { const el = $(id); el.style.height = Math.abs(v) * 50 + '%'; el.classList.toggle('neg', v < 0); }
  $('hWx').textContent = ({ clear: 'Cerah', cloudy: 'Mendung', rain: 'Hujan', storm: 'Ribut' }[s.weather]) + ' · ' + clockStr() + ' · ' + ({ tengkujuh: 'Tengkujuh', kemarau: 'Kemarau', biasa: 'Biasa' }[seasonOf(s.month)]);
  G.infoT = (G.infoT || 0) + 1; if (G.infoT % 4 === 0 && infoI >= 0 && !$('info').classList.contains('hidden')) showInfo(infoI);
}
function clockStr() { const h = Math.floor(G.tod * 24), m = Math.floor((G.tod * 24 - h) * 60); return `${String(h).padStart(2, '0')}:${String(Math.floor(m / 10) * 10).padStart(2, '0')}`; }

// ---------- Siang-malam & cuaca ----------
const C = (h) => new THREE.Color(h);
const PAL = { day: { top: C('#3f86d8'), hor: C('#bfe3ff'), hemi: C('#cfe8ff'), gnd: C('#5c6b3a') }, set: { top: C('#3b4f9a'), hor: C('#ffad7a'), hemi: C('#ffd2b0'), gnd: C('#5a4636') }, night: { top: C('#060c22'), hor: C('#1b2c52'), hemi: C('#6f8fd0'), gnd: C('#2a3040') } };
const tc = new THREE.Color(), th = new THREE.Color(), grey = C('#8d96a0'), greyN = C('#1a1e26');
function applyTime(dt) {
  const s = G.sim; const fixed = G.demo ? null : ST.dayNight;
  if (fixed === 'day') G.tod = lerp(G.tod, 0.42, Math.min(1, dt)); else if (fixed === 'night') G.tod = lerp(G.tod, 0.94, Math.min(1, dt));
  else G.tod = (G.tod + dt * (G.demo ? 1 / 70 : (G.speed || G.visit ? 1 / 240 * Math.min(G.speed || 1, 2) : 0))) % 1;
  const a = (G.tod - 0.25) * Math.PI * 2, sy = Math.sin(a), night = clamp((0.12 - sy) / 0.3, 0, 1), dusk = clamp(1 - Math.abs(sy) / 0.35, 0, 1) * (1 - night * 0.6);
  const wxT = s ? { clear: 0, cloudy: 0.4, rain: 0.75, storm: 1 }[s.weather] : 0; G.wx += (wxT - G.wx) * Math.min(1, dt * 0.25);
  const wx = G.wx;
  const sunDir = new THREE.Vector3(Math.cos(a) * 0.75, Math.max(sy, 0.08), 0.55).normalize(); const moon = new THREE.Vector3(-sunDir.x, Math.max(-sy, 0.25), -0.4).normalize();
  const mix = (k) => { const d = PAL.day[k], st = PAL.set[k], n = PAL.night[k]; tc.copy(d).lerp(st, dusk).lerp(n, night); return tc; };
  const top = mix('top').clone().lerp(night > 0.5 ? greyN : grey, wx * 0.6), hor = mix('hor').clone().lerp(night > 0.5 ? greyN : grey.clone().multiplyScalar(1.2), wx * 0.55);
  const u = sky.material.uniforms; u.uTop.value.copy(top); u.uHor.value.copy(hor); u.uSun.value.copy(sy > -0.2 ? sunDir : moon.clone().negate()); u.uNight.value = night; u.uTime.value += dt; u.uCloud.value = 0.35 + wx * 0.55;
  u.uSunCol.value.set(dusk > 0.4 ? '#ffb070' : '#fff2c8');
  const fl = G.flash; G.flash = Math.max(0, G.flash - dt * 3);
  hemi.color.copy(mix('hemi')); hemi.groundColor.copy(mix('gnd')); hemi.intensity = (0.95 - night * 0.35) * (1 - wx * 0.25) + fl * 2;
  const sd = night > 0.5 ? moon : sunDir; sun.color.set(night > 0.5 ? '#9fb8ff' : dusk > 0.4 ? '#ffc08a' : '#fff2d6');
  sun.intensity = night > 0.5 ? 0.7 : (2.6 * (1 - night) * (1 - wx * 0.6) * (0.55 + 0.45 * (1 - dusk)));
  const tgt = new THREE.Vector3(cam.x, 0, cam.z); sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(sd, 80);
  const ext = clamp(cam.dist * 0.9, 18, 60), sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix(); }
  scene.fog.color.copy(hor); scene.fog.near = 70 + cam.dist * 0.6 - wx * 40; scene.fog.far = 260 + cam.dist * 2 - wx * 120;
  renderer.setClearColor(hor);
  const wu = water.material.uniforms; wu.uTime.value += dt; wu.uSun.value.copy(sunDir); wu.uSky.value.copy(hor); wu.uNight.value = night; wu.uRain.value = wx;
  bloom.strength = 0.1 + night * 0.5 + fl * 0.3; bloom.threshold = 0.88 - night * 0.3; bloom.radius = 0.5;
  renderer.toneMappingExposure = 1.05 - wx * 0.15 + night * 0.15;
  // kilat semasa ribut
  if (s && s.weather === 'storm' && Math.random() < dt * 0.12) { G.flash = 1; setTimeout(() => SFX.thunder(), 300 + Math.random() * 900); }
  const rain = s ? ({ rain: 0.55, storm: 1 }[s.weather] || 0) : 0; G.rainAmt = lerp(G.rainAmt || 0, rain, Math.min(1, dt * 0.5));
  return night;
}

// ---------- Gelung utama ----------
let last = performance.now(), fpsT = 0, fpsN = 0, lowT = 0, hudT = 0, goalT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw), simDt = Math.min(0.25, raw); last = now;
  const s = G.sim; if (!s) return;
  if (G.demo) { cam.tyaw += dt * 0.05; } if (G.photo && G.photo.spin) { cam.tyaw += dt * 0.12; }
  for (const a of held) camAct(a, dt * 8);
  placeCamera(dt);
  if (G.playing && G.speed && !G.visit) { let rem = simDt * G.speed; while (rem > 0) { const st = Math.min(rem, 0.1); s.step(st); rem -= st; } flushEvents(); }
  const night = applyTime(dt);
  G.view.update(dt, night, now / 1000); G.view.rainTick(dt, G.rainAmt || 0, new THREE.Vector3(cam.x, 0, cam.z));
  G.peds.update(dt * (G.playing ? (G.visit ? 1 : Math.max(G.speed, 0)) : 1), night);
  G.traffic.update(dt * (G.playing ? (G.visit ? 1 : Math.max(G.speed, 0)) : 1) || 0, night);
  setAmbient(G.playing ? Math.min(1, s.pop / 4000) * (G.speed ? 1 : 0.4) : 0.3, G.rainAmt || 0);
  if (quality === 'high') composer.render(); else renderer.render(scene, camera);
  if (G.snap) { G.snap = false; canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'bandar-sim-' + Date.now() + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Gambar disimpan', 'good'); }, 'image/png'); }
  if (G.playing) {
    hudT += dt; if (hudT > 0.25) { hudT = 0; updateHUD(); }
    goalT += dt; if (goalT > 1) { goalT = 0; checkGoals(); stallCheck(); }
    G.saveT = (G.saveT || 0) + dt; if (G.saveT > 30) { G.saveT = 0; doSave(); }
  }
  fpsT += dt; fpsN++; if (fpsT >= 1) { const fps = fpsN / fpsT; G.fps = fps; fpsT = 0; fpsN = 0;
    if (ST.quality === 'auto' && quality === 'high' && !window.__noAuto) { if (fps < 30) { if (++lowT >= 4) setQuality('low', true); } else lowT = 0; } }
}

// ---------- Mula ----------
buildCats(); applySettings();
new ResizeObserver(() => document.documentElement.style.setProperty('--hudH', document.querySelector('.top').offsetHeight + 'px')).observe(document.querySelector('.top'));
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
await loadKit();
loadWorld(MAPS[0], null, true); cam.tdist = cam.dist = 46; cam.tpitch = cam.pitch = 0.62; G.tod = 0.7; refreshMenu(); resize();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && !inPreview() && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
// akses ujian
window.__game = { G, cam, ST, openCity, openCities, doUndo, startVisit, startPhoto, endPhoto, advise, shareCity, snap, pushUndo, groundAt, setSpeed, startGame, MAPS, setLayer, setTool, toast, setQuality, openGoals, openBudget, openSettings, openPause, goMenu, doSave, showInfo, K };

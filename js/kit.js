// Pemuat model 3D kit (Kenney CC0). Setiap GLB digabung jadi satu BufferGeometry, diskala supaya muat 1 petak.
// Jika pemuatan gagal, permainan terus guna model buatan kod (models.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const kit = { ready: false, geo: {}, mat: {}, night: [], err: null };

// [keluarga, nama fail] -> { fit: lebar maksimum xz, h: tinggi maksimum (pilihan) }
const LIST = {
  com: { files: 'a b c d e f g h i k skyscraper-a skyscraper-b skyscraper-c skyscraper-d skyscraper-e', fit: 0.94 },
  ind: { files: 'b d e h i k l o', fit: 1.0 },
  road: { files: 'straight bend end crossroad intersection', fit: 0 },
  car: { files: 'sedan suv taxi hatchback-sports sedan-sports suv-luxury delivery van truck garbage-truck', fit: 0, len: 0.23 },
};
// jenis kereta ikut kumpulan lalu lintas (traffic.js)
export const CARS = { 0: ['sedan', 'suv', 'taxi', 'hatchback-sports', 'sedan-sports', 'suv-luxury'], 1: ['delivery', 'van'], 2: ['truck', 'garbage-truck'] };
export const CAR_LIST = [...CARS[0], ...CARS[1], ...CARS[2]];

const loader = new GLTFLoader();
const box = new THREE.Box3(), size = new THREE.Vector3(), ctr = new THREE.Vector3();

// Ambil GLB. Sandaran: models/pack.json (base64) untuk hos yang tak boleh hidang .glb (cth. artifact Claude)
let pack = null;
async function getBuf(url) {
  try { const r = await fetch(url); if (r.ok) { const b = await r.arrayBuffer(); if (new DataView(b).getUint32(0, true) === 0x46546c67) return b; } } catch (e) { /* guna pek */ }
  pack ||= await (await fetch('models/pack.json')).json();
  const bin = atob(pack[url]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer;
}

async function bake(fam, name, cfg) {
  const base = `models/${fam}/`;
  const buf = await getBuf(base + name + '.glb');
  const gltf = await new Promise((ok, no) => loader.parse(buf, base, ok, no));
  gltf.scene.updateMatrixWorld(true);
  const parts = []; let map = null;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const ng = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
    parts.push(ng); if (!map && o.material.map) map = o.material.map;
  });
  const geo = mergeGeometries(parts, false);
  geo.computeBoundingBox(); box.copy(geo.boundingBox); box.getSize(size); box.getCenter(ctr);
  let s = 1;
  if (cfg.fit) s = cfg.fit / Math.max(size.x, size.z);
  if (cfg.len) s = cfg.len / Math.max(size.x, size.z);
  geo.translate(-ctr.x, -box.min.y, -ctr.z); geo.scale(s, s, s);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { geo, map };
}

// tingkap menyala waktu malam: peta 'emissive' dari piksel biru (kaca) dalam palet warna
function glow(mat, map) {
  const im = map.image; if (!im) return; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); const win = b >= mx && b - r > 40 && mx > 140 && (mx - mn) / mx > 0.25;
    if (win) { a[i] = 255; a[i + 1] = 214; a[i + 2] = 150; } else { a[i] = a[i + 1] = a[i + 2] = 0; } a[i + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.colorSpace = THREE.SRGBColorSpace; t.offset.copy(map.offset); t.repeat.copy(map.repeat); t.channel = map.channel;
  mat.emissiveMap = t; mat.emissive = new THREE.Color('#ffffff'); mat.emissiveIntensity = 0; kit.night.push(mat);
}

export async function loadKit() {
  try {
    const jobs = [];
    for (const [fam, cfg] of Object.entries(LIST)) for (const n of cfg.files.split(' ')) jobs.push(bake(fam, n, cfg).then((r) => {
      kit.geo[fam + '/' + n] = r.geo; if (r.map && !kit.mat[fam]) { r.map.colorSpace = THREE.SRGBColorSpace; kit.mat[fam] = new THREE.MeshStandardMaterial({ map: r.map, roughness: 0.78, metalness: 0.0 }); if (fam === 'com' || fam === 'ind') glow(kit.mat[fam], r.map); }
    }));
    await Promise.all(jobs); kit.ready = true;
  } catch (e) { kit.err = String(e); kit.ready = false; console.warn('Kit 3D gagal dimuat, guna model kod:', e); }
  return kit.ready;
}

// pemetaan bangunan zon: jenis (1 R, 2 C, 3 I), tahap, varian -> [keluarga, nama]
const ZMAP = {
  1: { 1: ['a', 'b', 'c', 'd'], 2: ['f', 'g', 'i'], 3: ['skyscraper-d', 'skyscraper-e', 'skyscraper-b'], 4: ['skyscraper-a', 'skyscraper-c'], 5: ['skyscraper-c', 'skyscraper-b'], 6: ['skyscraper-e'] },
  2: { 1: ['e', 'h', 'b'], 2: ['k', 'g', 'i'], 3: ['skyscraper-a', 'skyscraper-c', 'skyscraper-b'] },
  3: { 1: ['h', 'i', 'k'], 2: ['b', 'e', 'l'], 3: ['d', 'o'], 4: ['d', 'o'] },
};
export function zoneKit(type, lvl, v) {
  if (!kit.ready) return null;
  const n = ZMAP[type][lvl][v % ZMAP[type][lvl].length], fam = type === 3 ? 'ind' : 'com';
  return { geo: kit.geo[fam + '/' + n], mat: kit.mat[fam] };
}

// jalan: bit topeng 1=U(-z) 2=T(+x) 4=S(+z) 8=B(-x). Asas kit: lurus=T+B, selekoh=B+S, hujung=T, simpang-T=B+T+S, silang=semua.
const rot90 = (m) => ((m & 2) ? 1 : 0) | ((m & 1) ? 8 : 0) | ((m & 8) ? 4 : 0) | ((m & 4) ? 2 : 0); // T->U->B->S->T
const roadCache = {};
export function roadKit(mask) {
  if (!kit.ready) return null;
  if (roadCache[mask]) return roadCache[mask];
  const cnt = [1, 2, 4, 8].filter((b) => mask & b).length;
  const [piece, base] = cnt <= 1 ? ['end', 2] : cnt === 4 ? ['crossroad', 15] : cnt === 3 ? ['intersection', 14] : (mask === 5 || mask === 10) ? ['straight', 10] : ['bend', 12];
  let m = base, k = 0; const want = cnt === 0 ? 2 : mask; while (m !== want && k < 4) { m = rot90(m); k++; }
  const g = kit.geo['road/' + piece].clone(); g.rotateY(k * Math.PI / 2); g.computeBoundingSphere();
  return (roadCache[mask] = g);
}

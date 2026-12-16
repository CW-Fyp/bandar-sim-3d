// Simpanan localStorage: tetapan & progres bandar (satu slot setiap peta).
import { DEFAULT_KEYS, DAILY } from './data.js';
const SK = 'bandarSim.set', GK = 'bandarSim.save.';
export const DEF_SET = { sound: true, music: true, musicVol: 0.5, sfxVol: 0.7, quality: 'auto', touchCtl: 'auto', dayNight: 'auto', disasters: true, icons: true, cars: 'normal', keys: DEFAULT_KEYS, lastMap: null, lastSlot: null, invertRot: false, friendName: '' };
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
export function loadSet() { const s = Object.assign({}, DEF_SET, get(SK) || {}); s.keys = Object.assign({}, DEFAULT_KEYS, s.keys || {}); return s; }
export function saveSet(s) { put(SK, s); }
export function loadCity(id) { return get(GK + id); }
export function saveCity(id, d) { d.savedAt = Date.now(); return put(GK + id, d); }
export function delCity(id) { try { localStorage.removeItem(GK + id); } catch (e) { } }
export function today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
// 3 misi harian ikut tarikh (sama untuk hari yang sama)
export function makeDaily(pop) {
  const t = today(); let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = DAILY.map((d, k) => k), pick = []; while (pick.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const k = pool.splice(h % pool.length, 1)[0]; pick.push(k); }
  const p = {}; for (const k of pick) p[DAILY[k].t] = 0;
  return { date: t, ids: pick, p, done: [], pop0: pop };
}

// ---- Slot simpanan berbilang (satu bandar = satu slot) ----
const IK = 'bandarSim.slots', SL = 'bandarSim.slot.', FK = 'bandarSim.friends';
export const newSlotId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function migrate() { // simpanan lama (satu setiap peta) -> slot
  try { if (localStorage.getItem('bandarSim.migrated')) return; localStorage.setItem('bandarSim.migrated', '1');
    for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (key && key.startsWith(GK)) { const d = get(key); if (d) { d.mapId = key.slice(GK.length); saveSlot(newSlotId(), 'Bandar lama (' + d.mapId + ')', d); } } } } catch (e) { }
}
export function listSlots() { migrate(); return (get(IK) || []).map((id) => { const d = get(SL + id); return d ? { id, name: d.name || 'Bandar', mapId: d.mapId || d.map, pop: d.popSave || 0, month: d.month || 0, savedAt: d.savedAt || 0, sandbox: !!d.sandbox } : null; }).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt); }
export function loadSlot(id) { return get(SL + id); }
export function saveSlot(id, name, d) { d.name = name; d.mapId = d.map; d.savedAt = Date.now(); const ok = put(SL + id, d); if (ok) { const ids = get(IK) || []; if (!ids.includes(id)) { ids.push(id); put(IK, ids); } } return ok; }
export function delSlot(id) { try { localStorage.removeItem(SL + id); } catch (e) { } put(IK, (get(IK) || []).filter((x) => x !== id)); }
export function renameSlot(id, name) { const d = get(SL + id); if (d) { d.name = name; put(SL + id, d); } }
// ---- Kawan (senarai tempatan; setiap kawan = syot kilat bandar yang dikongsi) ----
export const listFriends = () => get(FK) || [];
export function addFriend(name, code) { const f = listFriends().filter((x) => x.name !== name); f.push({ name, code, at: Date.now() }); put(FK, f); }
export function delFriend(name) { put(FK, listFriends().filter((x) => x.name !== name)); }
// ---- Kod kongsi: BS1.<gzip base64url> (sandaran BS0.<base64url> tanpa mampatan) ----
const b64u = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function pipe(u8, S) { const st = new Blob([u8]).stream().pipeThrough(new S('gzip')); return new Uint8Array(await new Response(st).arrayBuffer()); }
export async function encodeCity(d, owner) {
  const o = Object.assign({}, d); delete o.hist; delete o.daily; o.owner = owner || ''; const raw = new TextEncoder().encode(JSON.stringify(o));
  if (typeof CompressionStream !== 'undefined') return 'BS1.' + b64u(await pipe(raw, CompressionStream)); return 'BS0.' + b64u(raw);
}
export async function decodeCity(code) {
  code = (code || '').trim().replace(/\s+/g, ''); const m = code.match(/BS([01])\.([A-Za-z0-9_-]+)/); if (!m) throw new Error('Kod tidak sah');
  let u = unb64u(m[2]); if (m[1] === '1') { if (typeof DecompressionStream === 'undefined') throw new Error('Pelayar tidak menyokong kod ini'); u = await pipe(u, DecompressionStream); }
  const d = JSON.parse(new TextDecoder().decode(u)); if (!d || !d.kind || !d.map) throw new Error('Data bandar rosak'); return d;
}

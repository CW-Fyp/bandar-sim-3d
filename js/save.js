// Simpanan localStorage: tetapan & progres bandar (satu slot setiap peta).
import { DEFAULT_KEYS, DAILY } from './data.js';
const SK = 'bandarSim.set', GK = 'bandarSim.save.';
export const DEF_SET = { sound: true, music: true, musicVol: 0.5, sfxVol: 0.7, quality: 'auto', touchCtl: 'auto', dayNight: 'auto', disasters: true, icons: true, cars: 'normal', keys: DEFAULT_KEYS, lastMap: null };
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

// Bunyi disintesis WebAudio: muzik santai, ambien bandar, hujan, guruh & kesan UI. Tiada fail audio.
let ctx = null, music = null, sfx = null, amb = null, rainG = null, cityG = null, started = false, mTimer = null, step = 0;
const st = { sound: true, music: true, musicVol: 0.5, sfxVol: 0.7 };

function noiseBuf(sec = 2) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } return b; }
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  music = ctx.createGain(); sfx = ctx.createGain(); amb = ctx.createGain(); music.connect(ctx.destination); sfx.connect(ctx.destination); amb.connect(ctx.destination);
  // ambien: bunyi bandar (bising rendah) + hujan
  const nb = noiseBuf(3);
  const s1 = ctx.createBufferSource(); s1.buffer = nb; s1.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; cityG = ctx.createGain(); cityG.gain.value = 0; s1.connect(lp).connect(cityG).connect(amb); s1.start();
  const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf(2); s2.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; rainG = ctx.createGain(); rainG.gain.value = 0; s2.connect(hp).connect(rainG).connect(amb); s2.start();
  apply(); startMusic();
}
export function setAudio(o) { Object.assign(st, o); apply(); }
function apply() { if (!ctx) return; music.gain.value = st.music ? st.musicVol * 0.22 : 0; sfx.gain.value = st.sound ? st.sfxVol * 0.5 : 0; amb.gain.value = st.sound ? st.sfxVol * 0.6 : 0; }
export function setAmbient(city, rain) { if (!ctx) return; const t = ctx.currentTime; cityG.gain.setTargetAtTime(Math.min(0.12, city * 0.12), t, 0.5); rainG.gain.setTargetAtTime(rain * 0.18, t, 0.8); }

function tone(f, d, type = 'sine', v = 0.3, dest = sfx, t0 = 0, slide = 0) {
  if (!ctx) return; const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.05);
}
function burst(d, f = 800, v = 0.4, q = 1) { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf(1); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(bp).connect(g).connect(sfx); s.start(t); s.stop(t + d); }
export const SFX = {
  click: () => tone(880, 0.06, 'triangle', 0.18),
  tab: () => tone(660, 0.05, 'sine', 0.15),
  build: () => { burst(0.18, 300, 0.5, 0.8); tone(140, 0.18, 'sine', 0.3, sfx, 0, 70); },
  road: () => burst(0.08, 1200, 0.18, 2),
  zone: () => tone(520 + Math.random() * 60, 0.05, 'sine', 0.08),
  bull: () => { burst(0.35, 200, 0.6, 0.6); burst(0.25, 1500, 0.2, 1); },
  cash: () => { tone(1318, 0.12, 'square', 0.08); tone(1760, 0.2, 'square', 0.08, sfx, 0.08); },
  error: () => tone(180, 0.18, 'sawtooth', 0.12, sfx, 0, 120),
  mission: () => [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.25, 'triangle', 0.16, sfx, k * 0.09)),
  fire: () => { [0, 0.45, 0.9].forEach((t) => tone(950, 0.35, 'sawtooth', 0.06, sfx, t, 650)); },
  thunder: () => { burst(2.2, 90, 0.9, 0.4); burst(0.6, 400, 0.3, 0.5); },
};
// Muzik santai: pad + arpeggio pentatonik (gaya city-builder)
const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64]];
const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
function startMusic() {
  if (started || !ctx) return; started = true;
  const beat = 60 / 84 / 2;
  mTimer = setInterval(() => {
    if (!ctx || !st.music || ctx.state !== 'running') { step++; return; }
    const bar = Math.floor(step / 8) % 4, c = CH[bar], b = step % 8;
    if (b === 0) for (const n of c) tone(mf(n), beat * 8.2, 'sine', 0.05, music);
    if (b === 0) tone(mf(c[0] - 12), beat * 4, 'triangle', 0.12, music);
    if (b === 4) tone(mf(c[0] - 12 + 7), beat * 4, 'triangle', 0.08, music);
    const pent = [0, 2, 4, 7, 9]; if (Math.random() < 0.55) tone(mf(c[0] + 12 + pent[(Math.random() * 5) | 0]), beat * 1.6, 'triangle', 0.045, music);
    step++;
  }, (60 / 84 / 2) * 1000);
}

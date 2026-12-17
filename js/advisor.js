// Penasihat: baca keadaan bandar dan beri tip bila pemain tersekat. Pulangkan senarai {lv:'bad'|'warn'|'info', t, h} ikut keutamaan.
import { BLD, BKEYS } from './data.js';
import { K } from './sim.js';
export function advise(s, c) {
  const tips = [], add = (lv, t, h) => tips.push({ lv, t, h });
  const z = { 1: 0, 2: 0, 3: 0 }, zEmpty = { 1: 0, 2: 0, 3: 0 }; let roads = 0, noRoad = 0, noPow = 0, noWat = 0, burning = 0, flooded = 0, houses = 0;
  const L = s.kind.length;
  for (let i = 0; i < L; i++) {
    const k = s.kind[i];
    if (k === K.ROAD) roads++;
    if (k === K.ZONE) { const zz = s.zone[i]; z[zz]++; if (!s.lvl[i]) zEmpty[zz]++; else houses++; if (!s.connT || s.connT[i] < 0) noRoad++; else { if (!s.pow[i]) noPow++; if (!s.wat[i]) noWat++; } }
    if (s.fire[i] > 0) burning++; if (s.flood[i] > 0) flooded++;
  }
  const has = (k) => (c[k] || 0) > 0, pw = (c.coal || 0) + (c.solar || 0) + (c.wind || 0), wt = (c.pump || 0) + (c.tower || 0);
  if (!roads) { add('info', 'Mulakan dengan jalan', 'Pilih Jalan, seret di tanah lapang, tekan Sahkan. Semua bangunan mesti bersebelahan jalan.'); return tips; }
  if (!z[1] && !z[2] && !z[3]) add('info', 'Zonkan tanah di tepi jalan', 'Buka Zon dan seret Kediaman (hijau) di tepi jalan. Tambah Perniagaan dan Industri kemudian.');
  if (!pw) add('bad', 'Tiada janakuasa', 'Bina Turbin Angin atau Panel Solar bersebelahan jalan. Tanpa letrik bangunan tidak akan tumbuh.');
  if (!wt) add('bad', 'Tiada sumber air', 'Bina Pam Air di tepi air (bersebelahan jalan) atau Menara Air.');
  if (noRoad > 0) add('warn', `${noRoad} petak zon tidak bersentuhan jalan`, 'Zon mesti bersebelahan jalan. Sambung jalan ke tepi zon itu atau zon semula berhampiran jalan.');
  if (pw && s.powSup < s.powUse) add('bad', 'Letrik tidak cukup', `Bekalan ${Math.round(s.powSup)} < guna ${Math.round(s.powUse)}. Tambah janakuasa atau naik taraf (ketik bangunan → Naik taraf). Pastikan disambung ke jalan yang sama.`);
  if (wt && s.watSup < s.watUse) add('bad', 'Air tidak cukup', 'Tambah Pam Air / Menara Air atau naik tarafkannya.');
  if (pw && wt && (noPow || noWat) && !noRoad) add('warn', 'Sebahagian bangunan tiada letrik/air', 'Janakuasa dan pam mesti disambung melalui rangkaian jalan yang sama dengan bangunan tersebut. Semak lapisan Letrik & air.');
  if (s.money > 15000 && s.pop < 300 && roads > 8) {
    if (!houses) add('warn', 'Duit banyak tetapi belum ada penduduk', zEmpty[1] ? 'Zon kediaman sudah ada tetapi belum tumbuh: pastikan ada jalan, letrik dan air, dan permintaan R (bar hijau) positif.' : 'Zonkan Kediaman (hijau) di tepi jalan. Zon percuma mengikut luas petak yang kecil.');
    else add('warn', 'Duit banyak, penduduk sedikit', 'Perluas zon kediaman, tambah taman dan perkhidmatan (nilai tanah naik), kemudian naik taraf jalan supaya bangunan lebih tinggi.');
  }
  if (z[1] > 12 && s.pop < z[1] * 1.5 && houses < z[1] * 0.3) add('warn', 'Banyak zon rumah tetapi penduduk sedikit', 'Rumah belum dibina. Sebabnya lazim: tiada letrik/air, permintaan R rendah (tambah pekerjaan: zon Perniagaan/Industri) atau cukai terlalu tinggi.');
  if (s.demand.r < -0.2 && s.pop > 80) add('info', 'Permintaan kediaman rendah', 'Rakyat tidak cukup kerja. Zonkan Perniagaan dan Industri, atau turunkan cukai kediaman.');
  if (s.demand.c > 0.4 && s.pop > 100 && zEmpty[2] === 0) add('info', 'Perniagaan diperlukan', 'Permintaan C tinggi. Zonkan lebih banyak kawasan Perniagaan.');
  if (s.demand.i > 0.4 && s.pop > 100 && zEmpty[3] === 0) add('info', 'Industri diperlukan', 'Permintaan I tinggi. Zonkan Industri jauh dari rumah (pencemaran).');
  if (z[1] > 0 && z[2] === 0 && s.pop > 200) add('warn', 'Belum ada zon Perniagaan', 'Rakyat perlukan kedai dan pejabat untuk kerja dan cukai.');
  const avg = (s.tax.r + s.tax.c + s.tax.i) / 3; if (avg > 11 && s.happy < 55) add('warn', 'Cukai tinggi, rakyat tidak gembira', 'Turunkan cukai di Bajet. Cukai > 9% menurunkan permintaan.');
  if (s.happy < 40 && s.pop > 150) { const f = s.hf || {}; const w = Object.entries({ 'cukai': f.fT, 'perkhidmatan (polis/bomba/klinik/sekolah)': f.fS, 'pencemaran': f.fP, 'jenayah': f.fC, 'pekerjaan': f.fE, 'letrik/air': f.fU, 'trafik': f.fR }).filter(([, v]) => v !== undefined).sort((a, b) => a[1] - b[1])[0]; add('bad', 'Kegembiraan rendah', w ? `Punca terbesar: ${w[0]}. Buka Bajet untuk butiran.` : 'Buka Bajet untuk melihat puncanya.'); }
  if (s.pop > 300 && !has('fire')) add('warn', 'Tiada Balai Bomba', 'Kebakaran akan merebak. Bina Balai Bomba bersebelahan jalan.');
  if (s.pop > 500 && !has('police')) add('warn', 'Tiada Balai Polis', 'Jenayah meningkat dengan ketumpatan. Bina Balai Polis.');
  if (s.pop > 800 && !has('clinic') && !has('hosp')) add('warn', 'Tiada kemudahan kesihatan', 'Bina Klinik, kemudian Hospital bila bandar membesar.');
  if (s.pop > 1000 && !has('school')) add('info', 'Bina sekolah', 'Pendidikan perlu supaya bangunan naik ke tahap 3.');
  if (s.pop > 1200 && !has('sewage')) add('warn', 'Belum ada Loji Kumbahan', 'Bandar yang membesar perlu kumbahan. Bina Loji Kumbahan (menu Utiliti) kalau tidak kegembiraan & nilai tanah turun.');
  { let rd = 0; for (const k in s.queues) rd += s.readyCount(+k); if (rd > 0) add('info', rd + ' barang siap dikutip', 'Ketik Kilang/Kedai → Pengeluaran → Kutip, atau menu Bandar → Stor. Bahan boleh dijual atau guna untuk naik taraf separuh harga.'); }
  if (s.stored() >= s.stoCap && s.stoCap > 0) add('warn', 'Stor penuh', 'Jual bahan (Bandar → Stor) atau bina Gudang supaya pengeluaran boleh dikutip.');
  if (s.pop > 900 && !has('dump') && !has('recycle')) add('warn', 'Sampah belum diurus', 'Bina Tapak Pelupusan (atau Pusat Kitar Semula). Tanpa itu kegembiraan dan nilai tanah turun.');
  if (s.pop > 1500 && !has('busstop')) add('info', 'Pertimbangkan bas awam', 'Perhentian Bas mengurangkan kesesakan dan menaikkan kegembiraan sekitarnya.');
  if (s.hist.length > 4) { const h = s.hist.slice(-4); if (h.every((v, i) => !i || v.m < h[i - 1].m) && s.money < 8000) add('bad', 'Duit menurun', 'Perbelanjaan melebihi pendapatan. Naikkan cukai sedikit, atau tangguh bangunan berpenyelenggaraan tinggi.'); }
  if (s.money < 0) add('bad', 'Kas negatif', 'Naikkan cukai atau roboh bangunan mahal.');
  if (burning) add('bad', `${burning} petak terbakar`, 'Ketik bangunan yang terbakar → Padam api, atau bina Balai Bomba.');
  if (flooded) add('warn', `${flooded} petak dilanda banjir`, 'Bina Stesen Pam Banjir berhampiran air.');
  if (s.season === 'tengkujuh' && s.pop > 200 && !has('drain')) add('warn', 'Musim tengkujuh', 'Hujan lebat dan ribut lebih kerap. Bina Stesen Pam Banjir di tepi air.');
  if (s.pop > 2000 && !s.spec) add('info', 'Pilih pengkhususan bandar', 'Buka Dasar → Pengkhususan untuk bonus pendapatan atau perkembangan.');
  if (s.pop > 3000 && roads && s.stats.roads && !tips.length) add('info', 'Naik taraf jalan', 'Jalan tahap 2/3 membenarkan lalu lintas lebih lancar. Seret jalan tahap lebih tinggi di atas jalan sedia ada.');
  if (!tips.length) add('info', 'Bandar sihat', 'Teruskan: tambah zon, taman dan perkhidmatan, atau cuba pengkhususan bandar di Dasar.');
  const ord = { bad: 0, warn: 1, info: 2 }; tips.sort((a, b) => ord[a.lv] - ord[b.lv]); return tips;
}

// Sebab zon kosong tidak dibina (permintaan rendah) — ditunjuk dalam panel petak & toast
export function stallWhy(s, z) {
  const d = z === 1 ? s.demand.r : z === 2 ? s.demand.c : s.demand.i;
  if (d > 0.02) return 'Menunggu giliran dibina (permintaan ada)';
  const workers = Math.round(s.pop * 0.55), jobs = s.jobsC + s.jobsI + s.jobsS;
  if (z === 1) {
    if (jobs < workers) return `Tiada penduduk baru kerana KEKURANGAN PEKERJAAN (${jobs} kerja untuk ${workers} pekerja). Zonkan lebih Perniagaan/Industri.`;
    if (s.happy < 45) return 'Penduduk tidak mahu masuk: kegembiraan rendah. Tambah polis/bomba/klinik/taman atau turunkan cukai.';
    if (s.tax.r > 11) return 'Cukai rumah terlalu tinggi, penduduk tidak mahu masuk. Turunkan di Bajet.';
    return 'Permintaan rumah rendah buat masa ini.';
  }
  if (s.pop < 1) return 'Perlu penduduk dahulu.';
  return z === 2 ? 'Kedai cukup untuk bilangan penduduk. Tambah rumah dahulu.' : 'Kilang cukup untuk bilangan penduduk. Tambah rumah dahulu.';
}

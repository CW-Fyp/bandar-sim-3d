# Bandar Sim 3D

Game simulasi bina bandar 3D dalam pelayar — dari kampung kecil ke Metropolis. Boleh dipasang di phone sebagai aplikasi (PWA) tanpa APK.

**Main:** https://cw-fyp.github.io/bandar-sim-3d/ (selepas GitHub Pages dihidupkan)

## Ciri
- 3 peta: Pulau Tropika, Lembah Sungai, Teluk Pergunungan
- Jalan & jambatan, zon Kediaman / Perniagaan / Industri, bangunan tumbuh sendiri ikut permintaan
- Letrik & air (janakuasa arang, solar, angin, pam air, menara air) mengalir melalui rangkaian jalan
- Polis, bomba, klinik, hospital, sekolah, universiti, pam banjir, taman & 4 mercu tanda
- Trafik kereta, bas & lori (pandu sebelah kiri), kitaran siang-malam, hujan & ribut dengan kilat
- Bencana: kebakaran merebak & banjir (boleh dimatikan)
- 16 misi utama, 3 misi harian, 12 pencapaian, pangkat bandar
- Lapisan data: utiliti, nilai tanah, pencemaran, jenayah, trafik & liputan perkhidmatan
- Kawalan phone (sentuh, cubit, putar) & PC (tetikus, papan kekunci boleh ditukar)
- Grafik Tinggi/Rendah dengan turun automatik, progres disimpan dalam peranti

## Jalankan secara tempatan
Perlu pelayan http (bukan `file://`):
```
python3 -m http.server 8000
```
Buka http://localhost:8000

Three.js r160 (lesen MIT) disimpan dalam `vendor/`. Tiada build step.


## Kredit aset
Model bangunan, jalan dan kereta: Kenney (kenney.nl), lesen CC0. Lihat `models/LICENSE-Kenney.txt`.

## v1.2
Simulasi zon gaya SimCity: jalan 3 tahap, naik taraf, undo, dasar, pengkhususan, musim, sampah, bas, sandbox, mod foto, 8 peta, slot simpanan, kongsi/lawat bandar kawan (snapshot), penasihat, pejalan kaki. Lihat CLAUDE.md.

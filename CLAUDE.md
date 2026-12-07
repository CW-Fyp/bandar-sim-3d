# CLAUDE.md — Bandar Sim 3D (bandar-sim-3d)

## Ringkasan sistem
Game **simulasi bina bandar 3D** (gaya SimCity / Cities: Skylines / Pocket City, dimudahkan untuk phone) dalam pelayar, dibina sebagai **PWA** (Add to Home Screen, main offline, tanpa APK).
Teknologi: HTML + CSS + JavaScript ES module + **Three.js r160** + addon post-processing (bloom), semua dalam `vendor/` (disalin dari projek game-kereta-3d / Pulau Kristal). Tiada CDN, tiada build step, tiada npm. `three` dipetakan melalui `<script type="importmap">`.

Gameplay teras (dipilih pengguna: "Simulasi zon"): lukis jalan → zon R/C/I → janakuasa & sumber air disambung melalui rangkaian jalan → bangunan tumbuh sendiri ikut permintaan R/C/I → naik tahap ikut nilai tanah & pendidikan → cukai jadi pendapatan. Matlamat menang: **Metropolis 80,000 penduduk**.
Fungsi wajib (dipilih pengguna): trafik & kereta bergerak, siang-malam & cuaca, misi & pencapaian, bencana. Peta: **pilih peta** (3 peta).

## Struktur fail
```
index.html            Semua skrin: menu (latar bandar demo 3D), pilih peta, HUD (wang, penduduk, gembira, bar R/C/I, kelajuan, cuaca/jam), kad misi, bar alat + sub-menu, panel maklumat petak, butang kamera, panel umum, notis. Ikon SVG <symbol>.
style.css             UI kaca biru malam + kuning; responsif phone potret (HUD 2 baris), landskap pendek, PC; safe-area iPhone.
manifest.webmanifest  PWA (fullscreen, orientation any)
sw.js                 Service worker network-first, cache 'bandar-sim-v1' — KEMAS KINI senarai FILES bila tambah fail
js/data.js            N=64 (grid boleh bina), B=26 jidar hiasan, E=116 dunia; CAP penduduk/pekerjaan ikut tahap; ZPOW/ZWAT; COST; BLD (19 bangunan khas: util/serv/rec/mark, kos, penyelenggaraan, saiz 1/2, bekalan, jejari, buka ikut penduduk); MAPS (3); RANKS; MISSIONS (16); DAILY (8); ACH (12); ACTIONS & DEFAULT_KEYS; MONTHS
js/world.js           Jana peta (noise Perlin bersemai) → terr (LAND/WATER/HILL/SAND) + tree untuk E×E; mesh rupa bumi (2 bucu/petak, tanah boleh bina rata y=0, bukit, dasar laut); air shader (gelombang, fresnel, kilauan); langit shader (kecerunan, matahari, bulan, bintang, awan)
js/models.js          Pembina geometri GB (kotak bertingkap, bumbung pelana, silinder…) → BufferGeometry 3 kumpulan bahan [biasa, tingkap kediaman, kaca pejabat]; tekstur tingkap kanvas + emissive malam; zoneGeo(jenis,tahap,varian) — rumah kampung bertiang, teres, banglo, kedai 2 tingkat, pangsapuri, menara, pencakar langit, kilang, gudang…; specialGeo untuk 19 bangunan khas; jalan ikut topeng sambungan (16) + jambatan; pokok (biasa, pain, kelapa); kereta/bas/lori; lampu jalan; runtuhan
js/sim.js             Kelas Sim: petak (kind/zone/lvl/vari/bld/own), tindakan (road, setZone, place, bulldoze, extinguish), rangkaian jalan (komponen BFS), utiliti ikut komponen jalan (bekalan vs guna), liputan perkhidmatan, analyze() bulanan (pencemaran, jenayah, nilai tanah, kegembiraan, permintaan), economy() (cukai, pelancongan, penyelenggaraan), grow() (bina/naik/turun tahap), hazards() (api merebak, runtuhan, banjir, cuaca), startStorm(), serialize()/load()
js/city.js            CityView: InstancedMesh per varian bangunan zon (animasi naik dari tanah + debu), bangunan khas (Mesh + bilah turbin & roda gergasi berputar, lampu suar berkelip), jalan instanced per topeng, lampu jalan (bercahaya malam), pokok instanced (hiasan luar grid + dalam grid), kanvas lapisan zon & banjir, lapisan data (10 jenis), kursor/pratonton/ghost bangunan + cincin liputan, zarah (api, asap cerobong, debu), hujan, ikon masalah (letrik/air/jalan)
js/traffic.js         Kereta/bas/lori atas jalan, BFS laluan, **pandu sebelah kiri** (Malaysia), kesesakan → sim.traf; lampu kereta waktu malam
js/audio.js           WebAudio sintesis: muzik santai pentatonik, ambien bandar & hujan, guruh, kesan UI (bina, roboh, wang, misi, siren api)
js/save.js            localStorage 'bandarSim.set' (tetapan) & 'bandarSim.save.<petaId>' (satu slot setiap peta); makeDaily() — 3 misi harian ikut tarikh
js/main.js            Renderer + composer (bloom) + peta persekitaran pantulan kaca, kamera orbit (gerak/zum/putar/condong), input (tetikus, sentuhan 1 & 2 jari, papan kekunci boleh ditukar), alat (jalan L, zon segi empat, roboh, letak bangunan), UI panel (misi/harian/pencapaian/pangkat, bajet & cukai, lapisan, menu jeda, tetapan, bantuan, pasang PWA), kitaran siang-malam & cuaca, kilat, auto-grafik, simpan auto
vendor/               three.module.min.js r160 + addons/postprocessing & shaders
icons/                Ikon PWA 192/512/maskable (dijana Python PIL)
```

## Keputusan penting
- Perlu http/https (bukan `file://`). Service worker tidak didaftar dalam pratonton Claude (hostname "claude" / iframe).
- 1 petak = 1 unit dunia. Grid 64×64 di tengah dunia 116×116 (jidar = laut/gunung hiasan, tidak boleh dibina).
- **Utiliti mengalir melalui jalan** (bukan talian letrik): setiap komponen jalan ada bekalan & guna sendiri; kekurangan → sebahagian bangunan (hash tetap) tiada letrik/air.
- Zon dikira bersambung jika ada jalan dalam jarak ≤3 petak (gaya SimCity klasik) supaya blok padat boleh penuh.
- Bangunan utiliti & stesen pam banjir kebal banjir (pam air memang di tepi air — tanpa ini seluruh bandar hilang air semasa ribut).
- Permintaan: R ikut pekerjaan berbanding pekerja, C ikut penduduk, I ikut penduduk; cukai >9% dan kegembiraan rendah menurunkan permintaan.
- Tahap bangunan: tahap 2 perlu nilai tanah >0.42 & 250+ penduduk; tahap 3 perlu nilai tanah >0.62, pendidikan >0.35 & 2,500+ penduduk. Industri tahap 3 perlu pendidikan >0.55 & 4,000+.
- Masa: 1 bulan = 10 s permainan pada 1x (kelajuan 0/1/2/4). Kitaran hari = 240 s (Tetapan: Kitaran/Siang/Malam). Cuaca: cerah → mendung → hujan/ribut.
- Grafik TINGGI = bayang + bloom + pixel ratio ≤1.5 (phone)/1.75; RENDAH = tiada bayang/bloom, pixel ratio ≤1 (0.85 phone), kereta separuh. AUTO turun ke RENDAH jika FPS < 30 selama 4 s (`window.__noAuto` untuk ujian).
- Sentuhan: 1 jari = gerak (alat Lihat) / lukis (alat lain); 2 jari = cubit zum + putar + gerak. `touchend` preventDefault pada kanvas untuk elak "klik hantu" ke panel maklumat; panel maklumat abaikan klik <300 ms selepas dibuka; sub-menu hanya dilukis semula bila set bangunan terbuka berubah (elak butang tercabut semasa diketik).
- Semua nama bangunan/mercu tanda **rekaan/generik** — tiada jenama atau logo game sebenar.
- `window.__game` untuk ujian Playwright (G, cam, startGame, setSpeed, setLayer, openGoals, openBudget, openSettings, doSave, showInfo…).

## Sejarah
- **v1.0 (2026-12-07):** keseluruhan game dibina. Rujukan dicari: SimCity BuildIt (dikritik kerana timer & banyak mata wang → dielakkan), Pocket City (dipuji sebagai "Cities: Skylines di phone"), Cities: Skylines (trafik, utiliti, lapisan data), Tropico 6 (cuaca/bencana, kegembiraan, pelancongan).
  Ujian Chrome headless (SwiftShader): PC 1280×720, phone potret 390×844 & landskap 844×390 dengan sentuhan CDP sebenar (seret jalan, seret zon, cubit zum, ketik maklumat), simulasi 4x hingga 4,000+ penduduk, misi & ganjaran, misi harian dituntut, padam api, ribut + banjir, simpan → muat semula → Sambung, tukar kekunci, grafik RENDAH. Tiada ralat konsol.
  Pembetulan semasa ujian: import ZVARS salah modul; kawasan dalam blok tidak bersambung (jarak jalan ≤3); pam air dibanjiri → seluruh bandar tiada air (utiliti kebal banjir); asap cerobong terlalu besar; kaca pencakar langit terlalu gelap (tekstur & peta pantulan); malam terlalu gelap; HUD potret bertindih (2 baris + flex:none); butang sub-menu/maklumat tercabut kerana dilukis semula setiap saat; klik hantu selepas ketik peta menutup/menekan butang panel; tingkap silinder teregang; skrin Pilih Peta tidak di tengah.

## Isu tertunggak / idea
- Ujian prestasi hanya pada SwiftShader (perisian, ~10 FPS) — perlu cuba di phone sebenar; auto-grafik akan turunkan jika berat.
- Tiada kenderaan kecemasan (bomba) bergerak; api dipadam terus dalam liputan.
- Tiada lebuh raya/jalan besar, pengangkutan awam (bas/MRT), atau zon ketumpatan berbeza.
- Bangunan zon semuanya 1×1 (tiada bangunan 2×2 bergabung).
- GitHub Pages perlu dihidupkan oleh pengguna (Settings → Pages → Deploy from branch `main` / root). URL dijangka https://cw-fyp.github.io/bandar-sim-3d/.

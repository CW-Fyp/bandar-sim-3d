# CLAUDE.md — Bandar Sim 3D (bandar-sim-3d)
> Versi semasa: **v2.4** (lihat v1.2–v2.4 di bawah).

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
js/kit.js             Pemuat model 3D kit (GLTFLoader): muat GLB dari models/, gabung jadi satu BufferGeometry, skala muat 1 petak, bahan per keluarga (com/ind/road/car), peta emissive tingkap malam (dari piksel biru palet). zoneKit(jenis,tahap,varian) & roadKit(topeng; pilih kepingan + putaran). Jika gagal dimuat -> jatuh balik ke models.js.
js/models.js          (model buatan kod: kini hanya sandaran + bangunan khas, jambatan, lampu, pokok, runtuhan) Pembina geometri GB (kotak bertingkap, bumbung pelana, silinder…) → BufferGeometry 3 kumpulan bahan [biasa, tingkap kediaman, kaca pejabat]; tekstur tingkap kanvas + emissive malam; zoneGeo(jenis,tahap,varian) — rumah kampung bertiang, teres, banglo, kedai 2 tingkat, pangsapuri, menara, pencakar langit, kilang, gudang…; specialGeo untuk 19 bangunan khas; jalan ikut topeng sambungan (16) + jambatan; pokok (biasa, pain, kelapa); kereta/bas/lori; lampu jalan; runtuhan
js/sim.js             Kelas Sim: petak (kind/zone/lvl/vari/bld/own), tindakan (road, setZone, place, bulldoze, extinguish), rangkaian jalan (komponen BFS), utiliti ikut komponen jalan (bekalan vs guna), liputan perkhidmatan, analyze() bulanan (pencemaran, jenayah, nilai tanah, kegembiraan, permintaan), economy() (cukai, pelancongan, penyelenggaraan), grow() (bina/naik/turun tahap), hazards() (api merebak, runtuhan, banjir, cuaca), startStorm(), serialize()/load()
js/city.js            CityView: InstancedMesh per varian bangunan zon (animasi naik dari tanah + debu), bangunan khas (Mesh + bilah turbin & roda gergasi berputar, lampu suar berkelip), jalan instanced per topeng, lampu jalan (bercahaya malam), pokok instanced (hiasan luar grid + dalam grid), kanvas lapisan zon & banjir, lapisan data (10 jenis), kursor/pratonton/ghost bangunan + cincin liputan, zarah (api, asap cerobong, debu), hujan, ikon masalah (letrik/air/jalan)
js/traffic.js         Kereta/bas/lori atas jalan, BFS laluan, **pandu sebelah kiri** (Malaysia), kesesakan → sim.traf; lampu kereta waktu malam
js/audio.js           WebAudio sintesis: muzik santai pentatonik, ambien bandar & hujan, guruh, kesan UI (bina, roboh, wang, misi, siren api)
js/save.js            localStorage 'bandarSim.set' (tetapan) & 'bandarSim.save.<petaId>' (satu slot setiap peta); makeDaily() — 3 misi harian ikut tarikh
js/main.js            Renderer + composer (bloom) + peta persekitaran pantulan kaca, kamera orbit (gerak/zum/putar/condong), input (tetikus, sentuhan 1 & 2 jari, papan kekunci boleh ditukar), alat (jalan L, zon segi empat, roboh, letak bangunan), UI panel (misi/harian/pencapaian/pangkat, bajet & cukai, lapisan, menu jeda, tetapan, bantuan, pasang PWA), kitaran siang-malam & cuaca, kilat, auto-grafik, simpan auto
models/               Model GLB kit CC0 (Kenney City Kit Commercial/Industrial/Roads, Car Kit) dipilih sahaja (~5 MB): com/ ind/ road/ car/ masing-masing dengan Textures/colormap.png + LICENSE-Kenney.txt
vendor/               three.module.min.js r160 + addons/postprocessing, shaders, loaders/GLTFLoader.js, utils/BufferGeometryUtils.js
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

- **Model kit (v1.1):** bangunan zon, jalan & kereta guna model Kenney (CC0). Pemetaan: R1 com a-d; R2 com f,g,i; R3 skyscraper d,e,b; C1 com e,h,b; C2 com k,g,i; C3 skyscraper a,c,b; I1 ind h,i,k; I2 ind b,e,l; I3 ind d,o. Jalan: kepingan end/straight/bend/intersection(T)/crossroad diputar ikut topeng (bit 1=U(-z) 2=T(+x) 4=S(+z) 8=B(-x); asas kit: lurus=T+B, selekoh=B+S, hujung=T, T=B+T+S). Model berat (>2,600 segitiga) tidak dipilih demi phone. Bangunan khas (19), jambatan, lampu, pokok masih buatan kod.
- **Pengesahan binaan (v1.1):** jalan/zon/roboh/bangunan TIDAK terus dikenakan kos. Selepas seret/ketik keluar bar `#confirm` (Batal / Sahkan · $kos); duit hanya ditolak bila Sahkan (atau Enter). Seret baru menggantikan pratonton; Esc/Batal membuang; butang dilumpuhkan jika duit tak cukup. Pembetulan: `pending` diisytiharkan bersama `drag` (elak TDZ).
- Kad kit memuatkan bahan berasingan per keluarga kerana palet warna setiap kit berbeza.

## Sejarah
- **v1.0 (2026-12-07):** keseluruhan game dibina. Rujukan dicari: SimCity BuildIt (dikritik kerana timer & banyak mata wang → dielakkan), Pocket City (dipuji sebagai "Cities: Skylines di phone"), Cities: Skylines (trafik, utiliti, lapisan data), Tropico 6 (cuaca/bencana, kegembiraan, pelancongan).
  Ujian Chrome headless (SwiftShader): PC 1280×720, phone potret 390×844 & landskap 844×390 dengan sentuhan CDP sebenar (seret jalan, seret zon, cubit zum, ketik maklumat), simulasi 4x hingga 4,000+ penduduk, misi & ganjaran, misi harian dituntut, padam api, ribut + banjir, simpan → muat semula → Sambung, tukar kekunci, grafik RENDAH. Tiada ralat konsol.
  Pembetulan semasa ujian: import ZVARS salah modul; kawasan dalam blok tidak bersambung (jarak jalan ≤3); pam air dibanjiri → seluruh bandar tiada air (utiliti kebal banjir); asap cerobong terlalu besar; kaca pencakar langit terlalu gelap (tekstur & peta pantulan); malam terlalu gelap; HUD potret bertindih (2 baris + flex:none); butang sub-menu/maklumat tercabut kerana dilukis semula setiap saat; klik hantu selepas ketik peta menutup/menekan butang panel; tingkap silinder teregang; skrin Pilih Peta tidak di tengah.

- **v1.1 (2026-12-16):** model kit menggantikan model kod untuk zon/jalan/kereta; tingkap menyala malam; pengesahan Sahkan/Batal. Ujian: t1–t9, final, fon phone potret/landskap (sentuhan CDP) lulus. Pembetulan: ujian lama tunggu 3 s (kini tunggu `__game`); ujian jalan perlu klik Sahkan; tapak diulang.

## Isu tertunggak / idea
- Prestasi model kit pada phone sebenar belum diuji (SwiftShader ~10 FPS sahaja): kira-kira 1,100–3,000 segitiga/bangunan; auto-grafik akan turun ke RENDAH (tiada bayang/bloom). Jika berat: guna varian low-detail Kenney bila zum jauh.
- Gabungan gaya: bangunan khas & pokok masih gaya kod, bukan kit — boleh diganti (windmill/solar/water-tower ada dalam Industrial Kit).
- Aset lain yang dimuat naik (Furniture, Food, Office, Restaurant, Characters, Racing, Factory, Downtown MegaKit) belum digunakan dalam game ini.
- Cadangan rujukan (belum dibina, menunggu pilihan pengguna): daerah & polisi, bas awam, jalan besar/lengkung, trafik bijak, pengkhususan, sampah, musim, sandbox, mod foto, peta besar.
- Ujian prestasi hanya pada SwiftShader (perisian, ~10 FPS) — perlu cuba di phone sebenar; auto-grafik akan turunkan jika berat.
- Tiada kenderaan kecemasan (bomba) bergerak; api dipadam terus dalam liputan.
- Tiada lebuh raya/jalan besar, pengangkutan awam (bas/MRT), atau zon ketumpatan berbeza.
- Bangunan zon semuanya 1×1 (tiada bangunan 2×2 bergabung).
- GitHub Pages perlu dihidupkan oleh pengguna (Settings → Pages → Deploy from branch `main` / root). URL dijangka https://cw-fyp.github.io/bandar-sim-3d/.


## v1.2 (2026-12-17) — ringkasan perubahan
**Peraturan gaya SimCity:** semua zon & bangunan khas MESTI bersebelahan jalan (kecuali taman/taman besar/plaza). Jalan membawa letrik & air. Jalan ada **tahap 1–3** (Jalan Biasa / Jalan Raya / Lebuh Raya Bandar: kapasiti 1/1.8/3, laju 1/1.25/1.5, tahap 3 ada median hijau + lampu dua sisi); jalan boleh dinaik taraf (bayar beza kos). Bangunan perkhidmatan/janakuasa/pam/sampah boleh **naik taraf T1–T3** (kos 0.7×kos×tahap; bekalan & liputan bertambah).
**Fungsi baru:** Buat asal (Undo, bayar balik tepat; Ctrl+Z), Roboh perlu Sahkan, Penasihat (tip bila buntu — js/advisor.js), 8 Dasar, 4 Pengkhususan bandar, musim (tengkujuh bulan 10–1 = hujan/banjir lebih; kemarau 5–7 = api lebih), sampah (tapak pelupusan, kitar semula), perhentian bas, mod Sandbox (duit tak terhingga), mod foto (tangkap PNG, putar auto, masa hari), pejalan kaki (js/peds.js, instanced), trafik pintar (Dijkstra ikut kesesakan & tahap jalan), 8 peta (tambah kepulauan, delta, dataran, semenanjung, tanah-tinggi).
**Simpanan & kawan:** pelbagai slot (`bandarSim.slot.*`, migrasi simpanan lama), kongsi bandar melalui kod `BS1.<gzip base64url>` / fail `.bandar`, **lawat bandar kawan (baca sahaja, snapshot)**, senarai kawan (`bandarSim.friends`). TIADA pelayan → bukan dalam talian masa nyata; untuk itu perlu backend (cth PHP+MySQL di cPanel).
**Kawalan phone:** putaran 2 jari dibetulkan (`tyaw += Δang`), pilihan Tetapan "Songsangkan putaran 2 jari". Butang Undo diletak di kiri bawah (dulu di tengah menutup kawasan seret di landskap).
**Keputusan:** N kekal 64 (peta lebih besar perlu refaktor data.js/world/sim); `models/pack.json` tidak berubah; cache SW `bandar-sim-v3`.
**Ujian (v1.2):** t1–t11 + t4 (potret & landskap) + t3 (3 saiz) semua lulus, tiada ralat konsol. Pembetulan: submenu jalan menutup kanvas; tag alat terlalu panjang; slot tiada id; butang Undo menutup seret di landskap.
**Isu tertunggak v1.2:** FPS phone sebenar belum diuji; bas tidak bergerak (hanya liputan perhentian); tiada bulatan/jalan melengkung; pejalan kaki rekaan kod (bukan model kit); bangunan khas/pokok masih gaya kod; kawan masa nyata perlu pelayan; peta lebih besar belum dibuat.

## v1.3 (2026-12-17) — maklum balas kawan pengguna
- **Naik taraf kini nampak:** bangunan khas membesar 12%/tahap + bintang emas berputar di atas (city.js syncSpecials, `userData.lv/pips`).
- **Buat asal** dialih dari butang terapung ke panel maklumat (sebelah Naik taraf/Roboh); juga dalam menu Bandar & Ctrl+Z. `#bUndo` sentiasa tersembunyi.
- **Penduduk terhenti:** punca biasa = permintaan R ≈ 0 kerana pekerjaan < pekerja. Panel zon kosong kini terang-terangan beri sebab (`stallWhy` dalam advisor.js) + toast "Penduduk terhenti: …" (stallCheck, setiap 4 bulan, ada ≥6 zon R kosong).
- **Pengkhususan boleh ditukar** (bayar kos yang baru). **Panel (.sheet) legap** supaya butang bawah tak tembus; toast di bawah panel (z-index 15 < 20).
- **Kod kongsi BS2** (binari + gzip, tanpa `vari`/tree/hist): ~1.5K aksara untuk 5,000 penduduk (dulu ~7K). UI kongsi: "Hantar fail" (Web Share dengan fail .bandar.txt) utama, kod teks dalam `<details>`. Panel Kawan diterangkan 3 langkah.
- **Pepijat slot berganda dibetulkan:** migrasi simpanan lama mengulang kunci kerana indeks localStorage berubah semasa gelung → kini kumpul kunci dahulu; `dedupe()` buang salinan serupa sekali.
- **Kemajuan luar talian** (`offlineCatchUp` dalam main.js): bila sambung, masa berlalu disimulasi — 1 jam sebenar ≈ 18 bulan permainan, maks 60 bulan, tanpa bencana/cuaca buruk; toast ringkasan. Pelayar tak boleh jalan bila ditutup, jadi ini cara sahaja.
- Ujian baru: t12 (naik taraf visual, undo panel, BS2 roundtrip, migrasi), t13 (saiz kod bandar besar), t14 (luar talian). Semua suite lulus.

## v1.4 (2026-12-17) — diambil daripada projek rujukan `city-sim-full-project.zip`
**Dipilih pengguna:** rantaian pengeluaran, kumbahan + lencana status. (Jalan/utiliti/dasar: game ini sudah lebih lengkap — jalan 3 tahap, utiliti ikut komponen jalan, 8 dasar — jadi tiada yang disalin.)
**Rantaian pengeluaran (gaya SimCity BuildIt, dimudahkan, tiada mata wang kedua):**
- `data.js`: `ITEMS` (mentah: besi/kayu/plastik/benih/mineral dari Kilang Bahan Mentah; Kedai Bekalan: paku/papan/bata; Kedai Perkakasan: tukul/pita), `STORE_BASE=50`, `UPG_ITEMS` (T2: 2 paku+2 papan; T3: 2 bata+2 pita). Bangunan baru: `factory`, `supplies`, `hardware` (kategori `prod`, menu "Kilang"), `depot` (Gudang, +40 stor), `sewage` (Loji Kumbahan, kategori util).
- `sim.js`: `inv`, `queues`, `stoCap`; `startRecipe/collect/collectAll/sell/prodStep/readyCount/stored`; kilang tidak perlu letrik; kedai perlu letrik+air; dasar industri ×1.3 laju; item disimpan → naik taraf bangunan separuh harga (`upgItems`, `upgradeInfo.use`); `serialize/load` simpan `inv`+`queues`.
- `main.js`: modal `openProd` (kemas kini DALAM TEMPAT setiap 1 s — jangan render semula keseluruhan, butang akan tercabut), tab **Stor** dalam panel Bandar (jual / kutip), butang "Pengeluaran" di panel maklumat.
- `city.js`: ikon "siap dikutip" (kotak hijau + tanda semak) di atas bangunan.
**Kumbahan:** `cov.sew`, `sewPen()` (penduduk >700 tanpa liputan → nilai tanah & gembira turun, maks 0.16), lapisan data Kumbahan & Sampah, tip penasihat.
**Ujian:** t15 baru (penghasilan, stor, naik taraf guna item, kumbahan, simpan/muat). Suite penuh t1–t15, t3 (3 saiz), t4 (potret & landskap) lulus tanpa ralat konsol. Pembetulan semasa ujian: modal pengeluaran dirender semula setiap saat (butang tercabut); lokasi ujian Gudang di atas air.
**SW cache:** `bandar-sim-v5`.
**Nota:** 14 pautan YouTube tidak boleh dibuka (WebFetch disekat/had kadar) — mekanik dikaji melalui teks sahaja. Nama/aset SimCity/CS2 TIDAK disalin (generik sahaja).
**Isu tertunggak v1.4:** Undo naik taraf tidak mengembalikan item yang digunakan; tiada kenderaan lori/pergerakan barang; tiada pasaran/dagangan antara bandar kawan; FPS phone sebenar belum diuji; bas tidak bergerak; tiada jalan melengkung.

## v2.0 (2026-12-17) — Mod Pembina (gaya BuildIt), dikaji daripada 3 video gameplay pengguna (Part 2–4; Part 1 tidak sempat dimuat naik)
**Dilihat dalam video:** bina bangunan satu-satu dengan pemasa; gelembung syiling di atas bangunan, tap untuk kutip cukai; XP/level & naik level buka bangunan baru; kilang → bahan → kedai; stor bandar (kapasiti dinaik taraf); naik taraf rumah guna bahan (paku/papan/bata); perkhidmatan dengan overlay liputan hijau/merah; "Ready for upgrade"; kitaran jalan dua lorong. Aset/nama/watak SimCity TIDAK disalin (generik sahaja).
**Pilihan pengguna:** mod BARU dalam game yang sama (mod zon kekal). Dipilih pada skrin Bandar baru: kotak "Mod Pembina" (`sim.bi`).
**Kod:**
- `data.js`: `BI_COST=[0,150,260,400]`, `BI_TIME=[0,20,30,45]`, `BI_RATE=[0,1.6,4.5,11]` (syiling/saat ikut tahap), `BI_CAP=100` s.
- `sim.js`: `bi, tx[] (cukai terkumpul), bt[] (pemasa bina/naik taraf), xp, plv`; `grow()` mati dalam mod ini; `economy()` tiada cukai bulanan (hanya kos); `biBuild/biUpgrade/biCollect/biCollectAll/biStep`, `addXp/xpNeed/lvFor`, `prog` (kemajuan buka bangunan = level, bukan penduduk), peristiwa `coin`/`levelup`. Naik taraf guna item stor (UPG_ITEMS penuh, bukan separuh) + duit + pemasa. Serialize simpan `bi/xp/plv/bis`.
- `main.js`: HUD Lv + bar XP + butang "Kutip" (semua), panel zon: Bina / Kutip / Naik taraf, ketik bangunan yang cukai siap = kutip terus, toast level & syiling.
- `city.js`: ikon gelembung syiling (tertinggi bila siap ≥40% kapasiti) & ikon pembinaan (oren), ikon indeks 4 & 5.
**Ujian:** t16 baru (bina → pemasa → cukai → kutip → naik taraf guna item → kutip semua → simpan/muat). Suite penuh t1–t16, t3 (3 saiz), t4 (2 orientasi) lulus tanpa ralat konsol. Pembetulan semasa ujian: lokasi ujian atas air; ikon syiling tersembunyi di dalam model bangunan & tersasar satu petak (tambah +0.5, tinggi ikut tahap).
**Isu tertunggak v2.0:** kod kongsi BS2 tidak membawa `bi`/`tx`/`bt` (bandar Pembina yang dikongsi jadi mod zon); belum ada pasaran dagangan/permintaan penduduk bertanda, tiada kad "Ready for upgrade", tiada kawasan pengembangan berkunci, tiada bencana yang dilancarkan pemain; imbangan ekonomi belum disetel pada main sebenar; video Part 1 belum dikaji; video lain akan dikongsi pengguna.

## v2.1 (2026-12-17) — FASA 1 daripada pelan 6 fasa (naik taraf repo sedia ada; dokumen: bedah siasat 14 video + Master Prompt + Phased Prompts)
**Keputusan pengguna:** naik taraf PENUH repo ini (bukan projek baru), bina fasa demi fasa; INGATKAN pengguna untuk teruskan fasa seterusnya. Dokumen rujukan tidak dalam repo (di upload pengguna): `simcity-buildit-bedah-siasat.md`, `CLAUDE_BIG_PROMPT_SIMCITY_3D.md`, `CLAUDE_PHASED_BUILD_PROMPTS.md`. Nama/aset SimCity tidak disalin; mekanik & susun atur sahaja.
**Pelan fasa (ikut dokumen):** F1 HUD+lebuh raya (SIAP) · F2 bangunan 6 tahap kediaman, kilang 4 tahap, stor, gelembung topi keledar/barang, tray pengeluaran, Lv1–14 data · F3 overlay "white-out" (kuasa/air/kumbahan/bomba/polis/taman/trafik), kebahagiaan & pengabaian (abandoned) · F4 6 penasihat, gelembung warga + barang khas, City Hall (cukai ikut kebahagiaan), Mayor's Mansion · F5 Trade Depot, Global Trade HQ (30 s), Daniel's City · F6 tutorial Lv1–3, audio, EN/BM, kelajuan 1x/5x/20x, kod simpan.
**Fasa 1 (hanya dalam Mod Pembina, `body.bi`):**
- HUD baru (`#biHud` dalam index.html, gaya dalam hujung style.css): lencana level magenta + cincin XP (klik = info XP & bangunan level depan), jalur kaca kiri (Tetapan, Jiran/Bandar kawan, Peti masuk = tip penasihat + lencana), pil tengah (penduduk, stor `x/30`, kegembiraan + emoji), timbunan mata wang kanan (Simoleons, SimCash, Kunci Emas), dok kanan 6 butang: Jalan, Kediaman (alat zon R), Kedai (sub-menu `prod`), Kilang (alat zon I), Perkhidmatan (`svc` = util+serv), Pengkhususan (`spc` = rec+mark). Lencana kiraan: cukai siap (kediaman), barang siap (kedai/kilang).
- `main.js`: `biHud(s)` dalam `updateHUD`, `#bDock.onclick`; `renderSub` sokong `svc`/`spc`. Bar kategori lama (`#cats`) & statistik lama disembunyi dalam mod ini; jalur kelajuan/misi/bajet/lapisan dipindah ke tengah.
- `sim.js`: `cash` (SimCash, mula 50) & `keys` (mula 0) disimpan; stor asas Mod Pembina = 30 (bukan 50); duit mula Mod Pembina = 25,700.
- `city.js`: `makeHighway()/hwTick()` — lebuh raya serantau (papak + garis + 16 kereta instanced dua hala) di tepi kiri grid, hanya jika `sim.bi`.
**Belum (jadual fasa lain / diketahui):** peluasan tanah berkunci + Dozer parts (F4), kamera 22°–72° tepat spek, orientasi jalan lebuh raya tiada simpang masuk ke jalan bandar (jalan pemain belum disambung dengan lebuh raya), tiada perhentian kereta di persimpangan, SimCash/Kunci belum digunakan, grid kekal 64×64 (spek 48×32), HUD tidak dipaparkan dalam mod zon klasik.
**Ujian:** t17 baru (HUD pada 1280×720, 390×844, 844×390: dok 6 butang, sub-menu, peti masuk, lencana, stor, lebuh raya wujud) + suite penuh. Pembetulan semasa ujian: kelas `hidden` menyembunyikan HUD; Escape membuka menu; `stoCap` awal 50 (kini 30); jalur kelajuan bertindih mata wang di potret (dialih ke bawah); kamera +/- bertindih ikon kiri di landskap; dok bertindih sub-menu (padding kanan).


## v2.2 (2026-12-18) — jalan mudah, jalan utama, Fasa 2–3 (sebahagian), render lebih tajam
**Permintaan pengguna:** (1) jalan susah dibuat sebab auto-align bentuk-L bertukar bila seret; (2) tiap peta ada satu jalan utama dari luar (macam lebuh raya) masuk ke bandar; (3) render/peta nampak berkotak-kotak/pixelated; (4) betulkan kelemahan Fasa 1; (5) teruskan Fasa 2 & 3.
**Dibuat:**
- **Alat jalan bebas** (`extendPath` dalam main.js): laluan mengikut jari petak demi petak (4-sambungan), selekoh di mana jari belok; gerak balik ke petak sebelumnya = undur/padam. Tiada lagi tekaan bentuk-L.
- **Jalan utama** (`sim.makeEntry/isMain`, `sim.entry`): 8 petak jalan T3 dari tepi kiri grid pada baris paling sesuai (elak bukit/bangunan, tepi air kena penalti), disambung ke lebuh raya melalui `hwRamp` (city.js). Tidak boleh dirobohkan. Disimpan dalam `entry`; simpanan lama dapat entry baru. Lebuh raya kini nampak dalam SEMUA mod.
- **Render:** composer guna MSAA 4x (`samples:4`, tepi bangunan tak lagi bergerigi), bayang 4096 (PC), pixel ratio maks 2 (PC)/1.75 (phone), kanvas zon 20 px/petak (dulu 8, kabur), rupa bumi 3 bucu/petak (R=3).  **PERHATIAN:** jangan letak komen `//` pada baris yang sama dengan kod di main.js (komen pernah menelan `composer.addPass(RenderPass)` → skrin hitam).
- **Kamera:** condong dikunci 22°–72° (0.384–1.257 rad).
- **Fasa 3 (sebahagian):** overlay *white-out* (`CityView.whiteOut`: bahan dunia jadi putih kapur bila lapisan dibuka, dipulihkan bila tutup); bar lapisan atas-tengah dengan ◀ ▶ + statistik liputan/terbiar; **terbiar** (`sim.ab`, `abandonReason`, `isAband`: tiada jalan/letrik/air; tahap 3 perlu kumbahan, tahap 3 kediaman perlu polis; 40 s berterusan → terbiar, tiada cukai, ikon merah; pulih bila sebab hilang); panel **kebahagiaan** (klik pil emoji → `happyBreakdown`).
- **Fasa 2 (sebahagian):** ikon topi keledar kuning bila naik taraf sedia (`upgReady`: item stor mencukupi), `LV_TITLES` (tajuk Lv1–14) dipaparkan pada lencana level.
**Tidak dibuat (jujur):** 6 tahap bangunan kediaman (kekal 3 tahap model Kenney), kilang 4 tahap, dulang seret-lepas, jadual data Lv1–14 penuh, lencana Kunci/SimCash berfungsi, tanah berkunci/Dozer, grid 48×32, kelajuan 1x/5x/20x, 6 penasihat watak, Fasa 4–6. Hanya 3 video (Part 2–4) wujud dalam folder simcity; 14 video tidak ada pada mesin ini.
**Ujian:** t18 baru (jalan bebas + undur, jalan utama + dilindungi, white-out + header + ◀▶, terbiar, panel kebahagiaan). SW cache `bandar-sim-v8`.


## v2.3 (2026-12-18) — Fasa 2 (sambungan): 6 tahap kediaman, SimCash, Kunci Emas, terbiar (kebakaran)
**Video:** kesemua 14 video wujud dalam `C:\Users\meanj\Downloads\simcity` (sebelum ini hanya Part 2–4 dilihat). Dikaji kali ini: Part 1, 5 dan 6 (helaian bingkai tiap 30–40 s; tiada audio). Dilihat: tutorial Eva/Daniel ("sambung bandar ke lebuh raya utama"), pembinaan jalan dengan laluan hijau ikut jari + bar "Two-lane Road", dulang kilang heksagon (4 resipi + 2 slot dengan pemasa & harga SimCash), overlay putih dengan bar anak panah ◀ ▶ & ringkasan ("Ready for upgrade / Abandoned"), gelembung terbiar "Reason: No Fire Safety", overlay trafik "Upgrade Roads Heavy/Moderate". Kemudian Part 10 & 14 (lapisan perkhidmatan: bangunan TIADA liputan diwarna MERAH, diliputi cerah; legenda Coverage/No Coverage; tawaran dagangan jiran; kotak hadiah SimCash). Part 2–4 dilihat sebelum ini; Part 7–9, 11–13 BELUM dikaji.
**Kod:**
- Kediaman 6 tahap (Mod Pembina sahaja): `maxLvl(zone, bi)` dalam data.js; `CAP[1]`, `ZPOW/ZWAT[1]`, `BI_RATE`, `UPG_ITEMS` 4–6 dilanjutkan; kit.js ZMAP[1][4..6] guna model pencakar langit Kenney, city.js skala tinggi ×1.12/1.28 untuk tahap 5/6; models.js ZVARS & zoneHeight; ikon di atas bangunan ikut tinggi. Zon C/I kekal 3 tahap; mod klasik kekal 3 tahap.
- **SimCash** (`sim.cash`): "Siap segera" pembinaan/naik taraf (1 per 20 s baki, butang di panel bangunan) & item dulang pengeluaran (butang 💵 pada barisan); "Beli bahan kurang" untuk naik taraf (1 SimCash/item). Naik level beri +5 SimCash & +1 Kunci Emas.
- **Kunci Emas** (`sim.keys`): klik pil kunci → +10 stor kekal (maks +30, `stoBonus`, disimpan). Tafsiran SAYA (spesifikasi asal untuk tanah berkunci/Dozer belum dibuat).
- Terbiar: tambah sebab "Tiada keselamatan kebakaran" (tahap 3+); bar lapisan tunjuk "Sedia naik taraf n".
- **Lapisan liputan:** bila lapisan (bomba/polis/kesihatan/…/util) dibuka, bangunan zon diwarna merah jika tiada liputan (`syncZones` guna `this.mode`), + legenda dalam bar lapisan.
**Ujian:** t19 baru (tahap 2–6 paparan, beli bahan, siap segera, kunci→stor, had tahap, sebab kebakaran, serialize). SW cache `bandar-sim-v9`.
**Belum:** kilang 4 tahap, dulang heksagon bergaya (masih senarai), tanah berkunci/Dozer, grid 48×32, kelajuan 1x/5x/20x, Fasa 4–6, video Part 7–9 & 11–13.


## v2.4 (2026-12-18) — Fasa 2 (sambungan): kilang 4 tahap + dulang heksagon
- **Kilang (zon I) 4 tahap** dalam Mod Pembina: `maxLvl(zone,bi)` = kediaman 6, kilang 4, kedai 3, mod klasik 3. `CAP[3][4]=150`, `ZPOW/ZWAT[3][4]`, `ZMAP[3][4]` (model ind d,o), `ZVARS[3][4]`, `zoneHeight`; city.js skala tinggi ×1.3 untuk kilang tahap 4 + ikon lebih rendah. `UPG_ITEMS[4]` dikongsi dengan kediaman (papan 3 + tukul 2).
- **Dulang pengeluaran heksagon** (`openProd` dalam main.js, gaya hujung style.css `.hex`): baris slot (kosong "＋", berjalan dengan isi warna ikut kemajuan `--p`, siap = hijau) + grid resipi heksagon (ikon, bahan, masa, harga). Atribut `data-pstart`, `data-prush`, `data-pcollect` kekal. **PEPIJAT DIBETULKAN:** dulang dilukis semula setiap 1 s sehingga butang 💵 tercabut dari DOM semasa ditekan → kini slot hanya dilukis semula bila struktur (`dataset.sig`) berubah; kemajuan & kiraan detik dikemas kini DALAM TEMPAT.
- Ujian: t20 baru (kilang tahap 1–4, had tahap, naik taraf kilang, dulang hex + mula resipi + siap segera). Suite penuh t1–t20. SW cache `bandar-sim-v10`.
- Screenshot: `screenshots/v2.4_before_tray.png` (senarai) vs `v2.4_after_tray.png` (heksagon).
- **Belum:** tanah berkunci + Dozer, grid 48×32, kelajuan 1x/5x/20x, Fasa 4 (6 penasihat berwatak, gelembung warga, City Hall, Mayor's Mansion), Fasa 5 (dagangan), Fasa 6 (tutorial, EN/BM, kod simpan), video Part 7–9 & 11–13 belum dikaji, kedai (zon C) kekal 3 tahap.

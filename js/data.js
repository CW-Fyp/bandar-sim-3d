// Data game: saiz grid, bangunan, peta, misi, pencapaian, pangkat bandar.
export const N = 64;          // grid boleh bina N x N petak
export const B = 26;          // jidar hiasan di luar grid (laut / gunung)
export const E = N + 2 * B;   // saiz dunia penuh

// Kod zon
export const Z = { NONE: 0, R: 1, C: 2, I: 3 };
export const ZNAME = ['', 'Kediaman', 'Perniagaan', 'Industri'];
// Kapasiti setiap tahap bangunan zon (0 = tiada bangunan)
export const CAP = {
  1: [0, 12, 48, 170, 260, 380, 540],   // penduduk (tahap 4–6 hanya Mod Pembina)
  2: [0, 8, 30, 110],    // pekerjaan perniagaan
  3: [0, 16, 42, 90, 150],    // pekerjaan industri (tahap 4 hanya Mod Pembina)
};
export const ZPOW = { 1: [0, 1, 4, 12, 16, 20, 26], 2: [0, 2, 6, 16], 3: [0, 5, 11, 20, 30] };   // guna letrik
export const ZWAT = { 1: [0, 1, 4, 12, 16, 20, 26], 2: [0, 1, 4, 10], 3: [0, 4, 9, 16, 24] };    // guna air

// Kos asas
export const COST = { road: 12, bridge: 60, zone: 6, bulldoze: 3, tree: 2, roadL: [0, 12, 30, 70], bridgeL: [0, 60, 110, 170] };
// Jalan tahap 1/2/3: kapasiti (lalu lintas), kelajuan kereta, penyelenggaraan sebulan per petak
export const RLV = [null, { n: 'Jalan Biasa', cap: 1, sp: 1, up: 0.6, d: 'Murah. Muat sedikit kereta.' }, { n: 'Jalan Raya', cap: 1.8, sp: 1.25, up: 1.0, d: 'Lebih banyak kereta, lampu jalan & lintasan.' }, { n: 'Lebuh Raya Bandar', cap: 3, sp: 1.5, up: 1.6, d: 'Pembahagi jalan, paling lancar & laju.' }];

// Bangunan khas. cat: util | serv | rec | mark. size: 1 atau 2 (petak sisi).
// pw/wt = bekalan (positif) ; up = kos penyelenggaraan bulanan ; r = jejari liputan (petak)
export const BLD = {
  coal:   { n: 'Janakuasa Arang', cat: 'util', cost: 6000, up: 180, size: 2, pw: 1800, poll: 1.0, jobs: 40, unlock: 0, d: 'Letrik banyak & murah, tetapi mencemar.' },
  solar:  { n: 'Ladang Solar', cat: 'util', cost: 9000, up: 110, size: 2, pw: 700, jobs: 8, unlock: 400, d: 'Letrik bersih. Kurang bekalan berbanding arang.' },
  wind:   { n: 'Turbin Angin', cat: 'util', cost: 2500, up: 40, size: 1, pw: 180, jobs: 2, unlock: 0, d: 'Kecil & bersih. Lebih kuat di tepi laut/bukit.' },
  pump:   { n: 'Pam Air', cat: 'util', cost: 3000, up: 90, size: 1, wt: 1500, jobs: 10, unlock: 0, water: true, d: 'Mesti diletak bersebelahan air (laut/sungai/tasik).' },
  tower:  { n: 'Menara Air', cat: 'util', cost: 1500, up: 45, size: 1, wt: 320, jobs: 3, unlock: 0, d: 'Boleh diletak di mana-mana. Bekalan kecil.' },
  police: { n: 'Balai Polis', cat: 'serv', cost: 4000, up: 120, size: 1, r: 9, jobs: 20, unlock: 150, d: 'Kurangkan jenayah dalam kawasan liputan.' },
  fire:   { n: 'Balai Bomba', cat: 'serv', cost: 4000, up: 120, size: 1, r: 9, jobs: 20, unlock: 150, d: 'Kurangkan risiko kebakaran & padam api secara automatik.' },
  clinic: { n: 'Klinik', cat: 'serv', cost: 3500, up: 100, size: 1, r: 7, jobs: 15, unlock: 250, d: 'Kesihatan rakyat. Liputan kecil.' },
  hosp:   { n: 'Hospital', cat: 'serv', cost: 14000, up: 320, size: 2, r: 14, jobs: 120, unlock: 2500, d: 'Kesihatan, liputan besar.' },
  school: { n: 'Sekolah', cat: 'serv', cost: 4500, up: 130, size: 1, r: 9, jobs: 25, unlock: 300, d: 'Pendidikan: bangunan boleh naik tahap 3.' },
  univ:   { n: 'Universiti', cat: 'serv', cost: 20000, up: 400, size: 2, r: 16, jobs: 140, unlock: 6000, d: 'Pendidikan tinggi: industri & pejabat moden.' },
  drain:  { n: 'Stesen Pam Banjir', cat: 'serv', cost: 5000, up: 110, size: 1, r: 8, jobs: 10, unlock: 800, d: 'Lindungi kawasan daripada banjir ketika ribut.' },
  park:   { n: 'Taman Kecil', cat: 'rec', cost: 600, up: 12, size: 1, r: 4, unlock: 0, d: 'Naikkan nilai tanah & kegembiraan sekitar.' },
  bigpark:{ n: 'Taman Rekreasi', cat: 'rec', cost: 3500, up: 40, size: 2, r: 7, unlock: 1000, d: 'Taman besar dengan tasik kecil.' },
  plaza:  { n: 'Dataran Bandar', cat: 'rec', cost: 2500, up: 30, size: 1, r: 5, unlock: 1500, d: 'Dataran berair pancut. Disukai perniagaan.' },
  clock:  { n: 'Menara Jam', cat: 'mark', cost: 15000, up: 60, size: 1, r: 10, unlock: 3000, mark: true, d: 'Mercu tanda pertama. +kegembiraan, +pelancong.' },
  stadium:{ n: 'Stadium', cat: 'mark', cost: 45000, up: 300, size: 2, r: 16, unlock: 10000, mark: true, jobs: 60, d: 'Stadium bola. Pelancong & kegembiraan tinggi.' },
  tvt:    { n: 'Menara Tinjau', cat: 'mark', cost: 80000, up: 250, size: 1, r: 20, unlock: 25000, mark: true, jobs: 40, d: 'Menara tinjau setinggi awan, bersinar di malam hari.' },
  ferris: { n: 'Roda Gergasi', cat: 'mark', cost: 60000, up: 220, size: 2, r: 14, unlock: 40000, mark: true, jobs: 50, d: 'Roda gergasi berlampu di tepi air.' },
  // Tambahan v1.2 (letak di hujung supaya simpanan lama kekal sah)
  busstop:{ n: 'Perhentian Bas', cat: 'serv', cost: 800, up: 25, size: 1, r: 7, jobs: 2, unlock: 800, d: 'Bas awam berhenti di sini. Kurangkan kesesakan & naikkan kegembiraan.' },
  dump:   { n: 'Tapak Pelupusan', cat: 'util', cost: 3500, up: 80, size: 2, r: 12, jobs: 12, unlock: 500, garb: true, d: 'Kutip sampah sekitar. Sedikit bau (nilai tanah turun dekat).' },
  recycle:{ n: 'Pusat Kitar Semula', cat: 'util', cost: 9000, up: 160, size: 2, r: 15, jobs: 30, unlock: 3000, garb: true, d: 'Kutip & kitar semula sampah. Liputan lebih besar, bersih.' },
  // Tambahan v1.4 (rantaian pengeluaran gaya BuildIt + kumbahan; di hujung supaya simpanan lama kekal sah)
  sewage: { n: 'Loji Kumbahan', cat: 'util', cost: 7000, up: 140, size: 2, r: 14, jobs: 20, unlock: 700, sew: true, d: 'Rawat kumbahan sekitar. Tanpa loji, kegembiraan & nilai tanah turun bila bandar membesar.' },
  factory:{ n: 'Kilang Bahan Mentah', cat: 'prod', cost: 4000, up: 90, size: 2, jobs: 25, unlock: 400, prod: 'factory', slots: 3, d: 'Hasilkan besi, kayu, plastik, benih, mineral. Tiada kos bahan. Sedikit pencemaran.' },
  supplies:{ n: 'Kedai Bekalan', cat: 'prod', cost: 6000, up: 120, size: 1, jobs: 10, unlock: 600, prod: 'store1', slots: 3, d: 'Buat paku, papan & bata daripada bahan mentah. Perlu letrik & air.' },
  hardware:{ n: 'Kedai Perkakasan', cat: 'prod', cost: 7500, up: 140, size: 1, jobs: 10, unlock: 800, prod: 'store2', slots: 3, d: 'Buat tukul & pita. Perlu letrik & air.' },
  depot:  { n: 'Gudang', cat: 'prod', cost: 5000, up: 100, size: 2, jobs: 8, unlock: 500, store: 40, d: 'Tambah 40 kapasiti stor bahan.' },
};
export const BKEYS = Object.keys(BLD);
// Bangunan yang boleh dinaik taraf (tahap 1→3): liputan/bekalan lebih besar
export const canUpgrade = (b) => b.cat === 'serv' || b.pw || b.wt || b.garb || b.sew;
export const upgCost = (b, lv) => Math.round(b.cost * 0.7 * lv);

// Dasar bandar (dipilih di panel Dasar). up = kos sebulan.
export const POLICIES = {
  recycle: { n: 'Kempen Kitar Semula', up: 150, d: 'Sampah kurang, kegembiraan sedikit naik.' },
  green: { n: 'Bandar Hijau', up: 200, d: 'Pencemaran -25%.' },
  edu: { n: 'Pendidikan Percuma', up: 250, d: 'Liputan pendidikan +25% (bangunan lebih cepat naik tahap).' },
  safe: { n: 'Rondaan Komuniti', up: 200, d: 'Jenayah -20%.' },
  tour: { n: 'Kempen Pelancongan', up: 300, d: 'Pendapatan pelancongan +50%.' },
  nocar: { n: 'Hari Tanpa Kenderaan', up: 120, d: 'Kesesakan -30%, perniagaan sedikit turun.' },
  night: { n: 'Pasar Malam', up: 100, d: 'Cukai perniagaan +10%, bising sedikit (kegembiraan -1).' },
  ind: { n: 'Insentif Industri', up: 150, d: 'Permintaan industri +, tetapi lebih cemar.' },
};
// Pengkhususan bandar (satu sahaja, dibuka pada 2,000 penduduk)
export const SPECS = {
  tour: { n: 'Bandar Pelancongan', cost: 5000, d: 'Pendapatan pelancongan x1.6, kegembiraan +2.' },
  ind: { n: 'Bandar Perindustrian', cost: 5000, d: 'Cukai industri x1.25, permintaan industri +.' },
  edu: { n: 'Bandar Pendidikan', cost: 5000, d: 'Liputan pendidikan x1.2, nilai tanah +.' },
  tech: { n: 'Bandar Teknologi', cost: 9000, d: 'Cukai perniagaan x1.3. Dibuka pada 5,000 penduduk.' },
};
export const SEASON_N = { tengkujuh: 'Musim Tengkujuh', kemarau: 'Musim Kemarau', biasa: 'Musim Biasa' };
export const seasonOf = (month) => { const m = month % 12; return m === 10 || m === 11 || m === 0 || m === 1 ? 'tengkujuh' : m >= 5 && m <= 7 ? 'kemarau' : 'biasa'; };

// Peta: setiap satu dijana dengan benih + jenis
export const MAPS = [
  { id: 'pulau', n: 'Pulau Tropika', d: 'Pulau dikelilingi laut biru, pantai pasir & bukit di tengah. Tanah terhad, pemandangan cantik.', seed: 7, kind: 'island', money: 60000 },
  { id: 'lembah', n: 'Lembah Sungai', d: 'Tanah besar luas dengan sungai berliku & tasik. Banyak ruang, perlu jambatan.', seed: 21, kind: 'river', money: 60000 },
  { id: 'teluk', n: 'Teluk Pergunungan', d: 'Teluk di kaki gunung. Pantai di satu sisi, bukit di sisi lain. Mencabar.', seed: 42, kind: 'bay', money: 60000 },
  { id: 'kepulauan', n: 'Kepulauan Permata', d: 'Beberapa pulau kecil berdekatan. Jambatan jadi nadi bandar.', seed: 5, kind: 'archipelago', money: 70000 },
  { id: 'delta', n: 'Delta Sungai', d: 'Tanah rata di muara dengan banyak alur sungai ke laut. Mudah dibina, rawan banjir.', seed: 77, kind: 'delta', money: 60000 },
  { id: 'dataran', n: 'Dataran Hijau', d: 'Dataran luas dengan beberapa tasik kecil. Paling mudah untuk mula.', seed: 13, kind: 'plains', money: 50000 },
  { id: 'semenanjung', n: 'Semenanjung Pantai', d: 'Tanah menjulur ke laut dengan pantai tiga sisi. Pemandangan hebat, tanah memanjang.', seed: 31, kind: 'peninsula', money: 60000 },
  { id: 'tanah-tinggi', n: 'Tanah Tinggi', d: 'Dataran tinggi berbukit dengan tasik. Bukit tak boleh dibina, perlu rancang jalan.', seed: 88, kind: 'highland', money: 65000 },
];

// Pangkat bandar ikut penduduk. Matlamat menang: Metropolis.
export const RANKS = [
  { n: 'Kampung', p: 0 }, { n: 'Pekan', p: 500 }, { n: 'Bandar Kecil', p: 2500 }, { n: 'Bandar', p: 10000 },
  { n: 'Bandaraya', p: 30000 }, { n: 'Metropolis', p: 80000 },
];
export const WIN_POP = 80000;

// Rantaian misi utama (panduan & matlamat). t = jenis semakan, v = sasaran, $ = ganjaran
export const MISSIONS = [
  { n: 'Bina 10 petak jalan', t: 'roads', v: 10, $: 1000, h: 'Pilih alat Jalan, kemudian seret di atas tanah.' },
  { n: 'Zonkan 12 petak Kediaman', t: 'zoneR', v: 12, $: 1000, h: 'Zon hijau mesti bersebelahan jalan.' },
  { n: 'Bina sumber letrik', t: 'power', v: 1, $: 1500, h: 'Utiliti → Janakuasa Arang atau Turbin Angin, sambung ke jalan.' },
  { n: 'Bina sumber air', t: 'water', v: 1, $: 1500, h: 'Pam Air di tepi air, atau Menara Air di mana-mana.' },
  { n: 'Capai 100 penduduk', t: 'pop', v: 100, $: 2000, h: 'Rumah tumbuh bila ada jalan, letrik, air & permintaan.' },
  { n: 'Zonkan 8 Perniagaan & 8 Industri', t: 'zoneCI', v: 8, $: 2500, h: 'Penduduk perlukan kerja. Lihat bar permintaan R/C/I.' },
  { n: 'Capai 500 penduduk (Pekan)', t: 'pop', v: 500, $: 4000, h: 'Kekalkan kegembiraan dengan cukai berpatutan.' },
  { n: 'Bina Balai Bomba & Balai Polis', t: 'servPF', v: 2, $: 4000, h: 'Perkhidmatan → letak dekat kawasan ramai.' },
  { n: 'Bina Sekolah', t: 'b_school', v: 1, $: 3000, h: 'Pendidikan membolehkan bangunan naik tahap.' },
  { n: 'Capai kegembiraan 70%', t: 'happy', v: 70, $: 5000, h: 'Taman, perkhidmatan & kurang pencemaran.' },
  { n: 'Capai 2,500 penduduk (Bandar Kecil)', t: 'pop', v: 2500, $: 8000, h: 'Tambah zon & kembangkan jalan.' },
  { n: 'Bina Menara Jam', t: 'b_clock', v: 1, $: 6000, h: 'Mercu tanda dibuka pada 3,000 penduduk.' },
  { n: 'Capai 10,000 penduduk (Bandar)', t: 'pop', v: 10000, $: 20000, h: 'Bangunan tahap 3 perlukan nilai tanah & pendidikan tinggi.' },
  { n: 'Bina Stadium', t: 'b_stadium', v: 1, $: 20000, h: 'Dibuka pada 10,000 penduduk.' },
  { n: 'Capai 30,000 penduduk (Bandaraya)', t: 'pop', v: 30000, $: 50000, h: 'Universiti membantu industri moden.' },
  { n: 'Capai 80,000 penduduk (Metropolis)', t: 'pop', v: 80000, $: 150000, h: 'Matlamat akhir! Jadikan bandar anda Metropolis.' },
];

// Misi harian (3 dipilih setiap hari ikut tarikh)
export const DAILY = [
  { n: 'Bina 20 petak jalan hari ini', t: 'd_roads', v: 20, $: 1500 },
  { n: 'Zonkan 25 petak hari ini', t: 'd_zones', v: 25, $: 1500 },
  { n: 'Tambah 300 penduduk hari ini', t: 'd_pop', v: 300, $: 2500 },
  { n: 'Bina 3 taman hari ini', t: 'd_parks', v: 3, $: 1500 },
  { n: 'Padam 1 kebakaran', t: 'd_fire', v: 1, $: 2000 },
  { n: 'Kumpul $5,000 cukai hari ini', t: 'd_tax', v: 5000, $: 2000 },
  { n: 'Naik taraf 10 bangunan ke tahap lebih tinggi', t: 'd_lvl', v: 10, $: 2500 },
  { n: 'Bina 1 bangunan perkhidmatan', t: 'd_serv', v: 1, $: 1500 },
];

export const ACH = [
  { id: 'first_road', n: 'Jalan Pertama', d: 'Bina jalan pertama.' },
  { id: 'pop1k', n: 'Seribu Jiwa', d: 'Capai 1,000 penduduk.' },
  { id: 'pop10k', n: 'Sepuluh Ribu', d: 'Capai 10,000 penduduk.' },
  { id: 'pop50k', n: 'Lima Puluh Ribu', d: 'Capai 50,000 penduduk.' },
  { id: 'metro', n: 'Metropolis', d: 'Capai 80,000 penduduk — MENANG!' },
  { id: 'rich', n: 'Jutawan', d: 'Simpan $1,000,000 dalam kas.' },
  { id: 'green', n: 'Bandar Hijau', d: 'Letrik 100% daripada solar/angin dengan 2,000+ penduduk.' },
  { id: 'happy90', n: 'Rakyat Bahagia', d: 'Kegembiraan 90% dengan 1,000+ penduduk.' },
  { id: 'firefighter', n: 'Wira Bomba', d: 'Padam 10 kebakaran.' },
  { id: 'survivor', n: 'Tahan Banjir', d: 'Lalui ribut tanpa banjir di bandar 2,000+ penduduk.' },
  { id: 'tower3', n: 'Pencakar Langit', d: 'Ada 20 bangunan tahap 3.' },
  { id: 'landmarks', n: 'Kota Mercu Tanda', d: 'Bina semua 4 mercu tanda.' },
];

// Kekunci lalai papan kekunci (boleh ditukar di Tetapan)
export const ACTIONS = [
  ['up', 'Gerak ke atas'], ['down', 'Gerak ke bawah'], ['left', 'Gerak ke kiri'], ['right', 'Gerak ke kanan'],
  ['rotL', 'Putar kiri'], ['rotR', 'Putar kanan'], ['zin', 'Zum masuk'], ['zout', 'Zum keluar'],
  ['tiltU', 'Condong atas'], ['tiltD', 'Condong bawah'], ['pause', 'Jeda / sambung'], ['speed', 'Tukar kelajuan'],
  ['bull', 'Alat roboh'], ['road', 'Alat jalan'], ['esc', 'Batal alat'],
];
export const DEFAULT_KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  rotL: ['KeyQ', ''], rotR: ['KeyE', ''], zin: ['KeyZ', 'Equal'], zout: ['KeyX', 'Minus'],
  tiltU: ['KeyR', ''], tiltD: ['KeyF', ''], pause: ['Space', ''], speed: ['Tab', ''],
  bull: ['KeyB', ''], road: ['KeyJ', ''], esc: ['Escape', ''],
};

export const MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

// ---- Rantaian pengeluaran (gaya SimCity BuildIt): kilang -> bahan mentah -> kedai -> barang binaan ----
export const ITEMS = {
  besi:   { n: 'Besi', ic: '🔩', raw: true, time: 10, price: 10, make: 'factory' },
  kayu:   { n: 'Kayu', ic: '🪵', raw: true, time: 18, price: 20, make: 'factory' },
  plastik:{ n: 'Plastik', ic: '🧴', raw: true, time: 28, price: 25, make: 'factory' },
  benih:  { n: 'Benih', ic: '🌱', raw: true, time: 35, price: 30, make: 'factory' },
  mineral:{ n: 'Mineral', ic: '⛏️', raw: true, time: 45, price: 40, make: 'factory' },
  paku:   { n: 'Paku', ic: '📌', time: 15, price: 80, req: { besi: 2 }, make: 'store1' },
  papan:  { n: 'Papan', ic: '📏', time: 25, price: 120, req: { kayu: 2 }, make: 'store1' },
  bata:   { n: 'Bata', ic: '🧱', time: 35, price: 190, req: { mineral: 2 }, make: 'store1' },
  tukul:  { n: 'Tukul', ic: '🔨', time: 22, price: 90, req: { besi: 1, kayu: 1 }, make: 'store2' },
  pita:   { n: 'Pita ukur', ic: '📐', time: 30, price: 110, req: { besi: 1, plastik: 1 }, make: 'store2' },
};
export const STORE_BASE = 50;
// Naik taraf bangunan: guna bahan (jika ada) untuk kos separuh
export const UPG_ITEMS = { 2: { paku: 2, papan: 2 }, 3: { bata: 2, pita: 2 }, 4: { papan: 3, tukul: 2 }, 5: { bata: 3, pita: 3 }, 6: { paku: 4, tukul: 3, pita: 3 } };
export const maxLvl = (zone, bi) => (bi ? (zone === 1 ? 6 : zone === 3 ? 4 : 3) : 3); // Mod Pembina: kediaman 6 tahap, kilang 4 tahap

// Mod Pembina
export const BI_COST = [0, 150, 260, 400], BI_TIME = [0, 20, 30, 45], BI_RATE = [0, 1.6, 4.5, 11, 17, 25, 36], BI_CAP = 100;

export const LV_TITLES = ['', 'Perkampungan', 'Pekan Kecil', 'Pekan', 'Pekan Besar', 'Bandar Kecil', 'Bandar', 'Bandar Besar', 'Bandar Raya Kecil', 'Bandar Raya', 'Bandar Raya Besar', 'Metropolis Kecil', 'Metropolis', 'Metropolis Besar', 'Megapolis'];

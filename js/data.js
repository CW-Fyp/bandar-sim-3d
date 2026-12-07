// Data game: saiz grid, bangunan, peta, misi, pencapaian, pangkat bandar.
export const N = 64;          // grid boleh bina N x N petak
export const B = 26;          // jidar hiasan di luar grid (laut / gunung)
export const E = N + 2 * B;   // saiz dunia penuh

// Kod zon
export const Z = { NONE: 0, R: 1, C: 2, I: 3 };
export const ZNAME = ['', 'Kediaman', 'Perniagaan', 'Industri'];
// Kapasiti setiap tahap bangunan zon (0 = tiada bangunan)
export const CAP = {
  1: [0, 12, 48, 170],   // penduduk
  2: [0, 8, 30, 110],    // pekerjaan perniagaan
  3: [0, 16, 42, 90],    // pekerjaan industri
};
export const ZPOW = { 1: [0, 1, 4, 12], 2: [0, 2, 6, 16], 3: [0, 5, 11, 20] };   // guna letrik
export const ZWAT = { 1: [0, 1, 4, 12], 2: [0, 1, 4, 10], 3: [0, 4, 9, 16] };    // guna air

// Kos asas
export const COST = { road: 12, bridge: 60, zone: 6, bulldoze: 3, tree: 2 };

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
};
export const BKEYS = Object.keys(BLD);

// Peta: setiap satu dijana dengan benih + jenis
export const MAPS = [
  { id: 'pulau', n: 'Pulau Tropika', d: 'Pulau dikelilingi laut biru, pantai pasir & bukit di tengah. Tanah terhad, pemandangan cantik.', seed: 7, kind: 'island', money: 60000 },
  { id: 'lembah', n: 'Lembah Sungai', d: 'Tanah besar luas dengan sungai berliku & tasik. Banyak ruang, perlu jambatan.', seed: 21, kind: 'river', money: 60000 },
  { id: 'teluk', n: 'Teluk Pergunungan', d: 'Teluk di kaki gunung. Pantai di satu sisi, bukit di sisi lain. Mencabar.', seed: 42, kind: 'bay', money: 60000 },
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

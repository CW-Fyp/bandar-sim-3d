// Service worker: simpan semua fail supaya game boleh dimain offline selepas dipasang.
const CACHE = 'bandar-sim-v10';
const FILES = ['./', './index.html', './style.css', './manifest.webmanifest',
  './js/main.js', './js/data.js', './js/world.js', './js/models.js', './js/sim.js', './js/city.js', './js/traffic.js', './js/audio.js', './js/save.js', './js/kit.js', './js/advisor.js', './js/peds.js',
  './vendor/addons/loaders/GLTFLoader.js', './vendor/addons/utils/BufferGeometryUtils.js',
  './vendor/three.module.min.js', './vendor/addons/postprocessing/EffectComposer.js', './vendor/addons/postprocessing/RenderPass.js', './vendor/addons/postprocessing/UnrealBloomPass.js',
  './vendor/addons/postprocessing/OutputPass.js', './vendor/addons/postprocessing/Pass.js', './vendor/addons/postprocessing/ShaderPass.js', './vendor/addons/postprocessing/MaskPass.js',
  './vendor/addons/shaders/CopyShader.js', './vendor/addons/shaders/LuminosityHighPassShader.js', './vendor/addons/shaders/OutputShader.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './models/car/Textures/colormap.png', './models/car/delivery.glb', './models/car/garbage-truck.glb', './models/car/hatchback-sports.glb', './models/car/sedan-sports.glb', './models/car/sedan.glb', './models/car/suv-luxury.glb', './models/car/suv.glb', './models/car/taxi.glb', './models/car/truck.glb', './models/car/van.glb', './models/com/Textures/colormap.png', './models/com/a.glb', './models/com/b.glb', './models/com/c.glb', './models/com/d.glb', './models/com/e.glb', './models/com/f.glb', './models/com/g.glb', './models/com/h.glb', './models/com/i.glb', './models/com/k.glb', './models/com/skyscraper-a.glb', './models/com/skyscraper-b.glb', './models/com/skyscraper-c.glb', './models/com/skyscraper-d.glb', './models/com/skyscraper-e.glb', './models/ind/Textures/colormap.png', './models/ind/b.glb', './models/ind/d.glb', './models/ind/e.glb', './models/ind/h.glb', './models/ind/i.glb', './models/ind/k.glb', './models/ind/l.glb', './models/ind/o.glb', './models/road/Textures/colormap.png', './models/road/bend.glb', './models/road/crossroad.glb', './models/road/end.glb', './models/road/intersection.glb', './models/road/straight.glb'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rangkaian dahulu (kemas kini cepat sampai), cache sebagai sandaran offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});

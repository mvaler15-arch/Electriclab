/* Service worker de ElectroLab: funcionament sense connexió.
 * Estratègia: precache de tots els fitxers en instal·lar; «primer la xarxa» per a les
 * peticions del mateix origen (amb la còpia desada si no hi ha connexió). Una versió nova (VERSION) esborra les cachés antigues.
 * La llista es regenera amb: node tools/build-sw.mjs
 */
const VERSION = '0288f55b36';
const CACHE = `electrolab-${VERSION}`;
const ASSETS = [
  "./",
  "./css/base.css",
  "./css/electro.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg",
  "./index.html",
  "./js/app.js",
  "./js/art/detail.js",
  "./js/art/parts.js",
  "./js/data/activities.js",
  "./js/data/blocks.js",
  "./js/data/circuits.js",
  "./js/data/demos.js",
  "./js/data/faults.js",
  "./js/data/library.js",
  "./js/data/practices.js",
  "./js/engine/build.js",
  "./js/engine/format.js",
  "./js/engine/models.js",
  "./js/engine/networks.js",
  "./js/engine/solver.js",
  "./js/engine/validate.js",
  "./js/lab/autolayout.js",
  "./js/lab/geometry.js",
  "./js/lab/lay.js",
  "./js/lab/messages.js",
  "./js/lab/model.js",
  "./js/lab/view.js",
  "./js/scenes/generators.js",
  "./js/scenes/house.js",
  "./js/scenes/lighting.js",
  "./js/scenes/protection.js",
  "./js/state.js",
  "./js/ui/controls.js",
  "./js/ui/dom.js",
  "./js/ui/files.js",
  "./js/ui/sound.js",
  "./js/views/activities.js",
  "./js/views/b1.js",
  "./js/views/b2.js",
  "./js/views/b3.js",
  "./js/views/b4.js",
  "./js/views/b5.js",
  "./js/views/b6.js",
  "./js/views/b7.js",
  "./js/views/b8.js",
  "./js/views/challenges.js",
  "./js/views/common.js",
  "./js/views/demos.js",
  "./js/views/faults.js",
  "./js/views/formulari.js",
  "./js/views/home.js",
  "./js/views/lab.js",
  "./js/views/library.js",
  "./js/views/multimeter.js",
  "./js/views/notebook-store.js",
  "./js/views/notebook.js",
  "./js/views/settings.js",
  "./js/views/workshop.js",
  "./js/widgets/dnd.js",
  "./js/widgets/explorer.js",
  "./js/widgets/tasklab.js",
  "./manifest.webmanifest"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('electrolab-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Primer la xarxa (sempre la versió més nova); si no hi ha connexió, la còpia desada.
  e.respondWith(
    caches.open(CACHE).then((cache) =>
      fetch(req, { cache: 'no-cache' })
        .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(async () => (await cache.match(req, { ignoreSearch: true })) || cache.match('./index.html'))),
  );
});

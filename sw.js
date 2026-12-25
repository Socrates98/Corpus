const CACHE = 'corpus-v33';
// rutas relativas: la app vive en /Corpus/, no en la raíz del dominio
const SHELL = ['./', './index.html', './manifest.json', './privacy.html', './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png'];
// librerías sin las que la app no arranca
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.3/Sortable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  'https://www.gstatic.com/firebasejs/10.14.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.0/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.0/firebase-analytics-compat.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700;800&display=swap',
  'https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css'
];
const STATIC_HOSTS = ['cdnjs.cloudflare.com', 'www.gstatic.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL);
    await Promise.allSettled(LIBS.map(u => fetch(u, {mode:'no-cors'}).then(r => c.put(u, r))));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // solo cachés de Corpus: el dominio puede alojar otras apps
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('corpus-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase (datos y sesión), analíticas, etc. van siempre directos a la red
  if (url.origin !== location.origin && !STATIC_HOSTS.includes(url.hostname)) return;
  const isNav = req.mode === 'navigate';
  const cached = () => caches.match(req, {ignoreSearch: isNav}).then(r => r || (isNav ? caches.match('./index.html') : undefined));
  const network = fetch(req, isNav ? {cache:'no-cache'} : undefined).then(res => {
    if (res.ok || res.type === 'opaque') { const clone = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, clone))); }
    return res;
  });
  // red primero; si no hay o tarda más de 4 s, se usa la copia guardada
  const slow = new Promise(r => setTimeout(r, 4000)).then(cached).then(r => r || network);
  e.respondWith(Promise.race([network, slow]).catch(() => cached()));
});

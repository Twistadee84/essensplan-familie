/* Offline-Unterstützung: App-Dateien zwischenspeichern, Netzwerk bevorzugen.
   Schlechtes Netz (Supermarkt): Antwortet das Netz nicht binnen 3 s, kommt die gespeicherte Datei. */
const CACHE = 'was-essen-wir-v38';
const FILES = ['./', 'index.html', 'css/themes.css', 'css/app.css', 'css/widgets.css', 'config.js', 'js/core.js', 'js/sync.js', 'js/app.js', 'vendor/supabase-2.49.4.js', 'print.html', 'manifest.webmanifest', 'icons/icon.svg', 'img/plates/empty.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;  // Datenbank, KI, Teller-Bilder: direkt ans Netz
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; });
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const give = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(() => cached().then(give), 3000);
    net.then(r => { clearTimeout(t); give(r); }).catch(() => { clearTimeout(t); cached().then(r => { if (r) give(r); else if (!done) { done = true; resolve(Response.error()); } }); });
  }));
});

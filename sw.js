/* Offline-Betrieb. Nach jeder Änderung an der App die Zahl erhöhen. */
const PRE = 'london-', SHELL = PRE + 'shell-6';
const FILES = ['./', 'app.js', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  // Nur eigene Speicher löschen: andere Apps unter derselben Adresse teilen sich die Liste
  .then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(SHELL), key = e.request.mode === 'navigate' ? './' : e.request;
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    net.catch(() => {});
    const hit = await c.match(key);
    if (!hit) return net;
    return Promise.race([net.catch(() => hit), new Promise(res => setTimeout(() => res(hit), 2500))]);
  })());
});

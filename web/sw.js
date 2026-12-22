// Opens the app without a connection. Always prefers the newest files, and never stores anyone's data.
const NAME = 'fc-11', FILES = ['./', 'index.html', 'config.js', 'platform.js', 'core.js', 'sample.js', 'shots.js', 'app.js', 'privacy.html', 'manifest.webmanifest', 'icon-192.png', 'vendor/supabase.js', 'vendor/d3-hierarchy.min.js', 'vendor/icons.css', 'vendor/Phosphor-Fill.woff2', 'vendor/manrope.css', 'vendor/manrope-latin.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fc-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.search) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(NAME).then(c => c.put(e.request, copy)); } return r; }).catch(async () => await caches.match(e.request) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});

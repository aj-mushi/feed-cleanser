// Opens the app without a connection. Always prefers the newest files, and never stores anyone's data.
const NAME = 'fc-20', FILES = ['./', 'index.html', 'classic.html', 'classic.webmanifest', 'config.js', 'platform.js', 'core.js', 'sample.js', 'shots.js', 'app.js', 'privacy.html', 'privacy-sw.html', 'manifest.webmanifest', 'icon-192.png', 'vendor/supabase.js', 'vendor/d3-hierarchy.min.js', 'vendor/icons.css', 'vendor/Phosphor-Fill.woff2', 'vendor/manrope.css', 'vendor/manrope-latin.woff2',
  // The new design. The public records are large, so they are kept once they have been used.
  'new/', ...['app.css', 'lang.js', 'lang/sw.txt', 'lock.js', 'gate.js', 'glide.js', 'data.js', 'know.js', 'bubbles.js', 'sort.js', 'apps.js', 'yt.js', 'start.js', 'changes.js', 'totals.js', 'mix.js', 'app.js', 'icons.svg', 'inter-display.woff2', 'manifest.webmanifest', 'icon-192.png', 'known/picks.json'].map(f => 'new/' + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fc-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.search && e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !u.search) { const copy = r.clone(); caches.open(NAME).then(c => c.put(e.request, copy)); } return r; }).catch(async () => await caches.match(e.request) || (e.request.mode === 'navigate' ? caches.match(u.pathname.endsWith('/classic.html') ? 'classic.html' : u.pathname.includes('/new/') ? 'new/' : 'index.html') : Response.error())));
});

/* Service worker: keeps the app itself available offline. The data file (beans.dat) is cached by the
   app (phone.js) so it can show the copy it has at once and fetch a newer one in the background. */
const SHELL = 'bean-shell-abdc85c4';
const FILES = ['./', 'index.html', 'phone.css', 'phone.js', 'charts.js', 'home.js', 'outside.js', 'ask.js', 'notes.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bean-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(beans\.dat|version\.json)$/.test(u.pathname)) return;   // the app handles these
  if (/\/seeds\/[^/]+\.jpg$/.test(u.pathname)) {                   // seed photos: kept across app updates
    e.respondWith(caches.open('bean-seeds').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // cached copy at once (works with no signal); refresh it in the background for the next start
  const net = fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); }
    return r;
  });
  e.respondWith(caches.match(e.request, { ignoreSearch: true })
    .then(hit => hit || net.catch(() => caches.match('index.html'))));
  e.waitUntil(net.catch(() => null));
});

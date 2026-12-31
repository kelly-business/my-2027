/* Saves the app on the device so it opens with no internet. */
const NAME = 'my2027-v6', FILES = ['./', 'index.html', 'planner.css', 'planner.js', 'plans.js', 'storage.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('my2027-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const have = await c.match(r, { ignoreSearch: u.origin === location.origin }) || (r.mode === 'navigate' && await c.match('index.html'));
    const fresh = fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r, x.clone()); return x });
    if (have) { e.waitUntil(fresh.catch(() => {})); return have }
    return fresh;
  }));
});

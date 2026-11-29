// Minimal service worker: lets Android install Emberwood as an app. Everything still loads from the network,
// so updates arrive right away; only when offline does it fall back to whatever the browser cached.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});

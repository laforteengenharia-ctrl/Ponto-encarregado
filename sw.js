const CACHE_NAME = 'ponto-encarregado-v1';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  let url = new URL(e.request.url);
  // Chamadas para o Apps Script (outra origem) sempre vão direto pra rede — nunca
  // interceptamos essas aqui, quem cuida do offline pra elas é o app (fila no IndexedDB).
  if(url.origin !== self.location.origin) return;
  if(e.request.method !== 'GET') return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      let networkFetch = fetch(e.request).then(res => {
        if(res && res.status === 200){
          let resClone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, resClone));
        }
        return res;
      }).catch(() => cached);
      // Cache-first: responde rápido do cache se existir, mas atualiza em segundo plano.
      return cached || networkFetch;
    })
  );
});

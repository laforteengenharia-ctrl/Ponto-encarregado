const CACHE_NAME = 'ponto-encarregado-v2';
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

  let isHTML = e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');

  if(isHTML){
    // A tela principal SEMPRE tenta buscar a versão mais nova primeiro (rede).
    // Só usa a cópia salva se estiver offline de verdade. Isso garante que uma
    // atualização publicada no GitHub Pages apareça na próxima vez que abrir com
    // internet, em vez de ficar presa numa versão antiga guardada no celular.
    e.respondWith(
      fetch(e.request).then(res => {
        let resClone = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, resClone));
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // Ícones, manifesto etc.: cache primeiro (mudam raramente, prioriza velocidade).
  e.respondWith(
    caches.match(e.request).then(cached => {
      let networkFetch = fetch(e.request).then(res => {
        if(res && res.status === 200){
          let resClone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, resClone));
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});

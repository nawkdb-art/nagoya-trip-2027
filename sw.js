/* 나고야 3박 4일 — service worker
   - 문서(HTML/navigation)는 네트워크 우선(cache: 'no-cache') + 캐시 폴백 → 업데이트 즉시 반영
   - 아이콘·manifest 등 정적 파일은 캐시 우선 + 네트워크 폴백
   - install 프리캐시도 no-cache로 받아 GitHub Pages(max-age=600)의 오래된 응답을 피한다.
   - 다른 origin 요청은 건드리지 않는다. */
const CACHE_NAME = 'nagoya-trip-v2';
const CACHE_PREFIX = 'nagoya-trip-';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(
        PRECACHE_URLS.map((u) => new Request(u, { cache: 'no-cache' }))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 다른 origin 요청은 그대로 통과

  const accept = req.headers.get('accept') || '';
  const isDocument = req.mode === 'navigate' || accept.includes('text/html');

  if (isDocument) {
    // 네트워크 우선(no-cache), 실패 시 캐시 폴백
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req)
          .then((hit) => hit || caches.match('./index.html'))
          .then((hit) => hit || caches.match('./'))
          .then((hit) => hit || new Response('오프라인 상태입니다.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          }))
        )
    );
    return;
  }

  // 정적 파일: 캐시 우선 + 네트워크 폴백 (성공 시 캐시에 저장)
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

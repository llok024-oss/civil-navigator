/* Civil Navigator 서비스워커 — 오프라인 사용과 빠른 재방문을 위한 캐시.
   VERSION과 CORE는 tools/release.py가 자동으로 채웁니다. 직접 고치지 마세요. */
const VERSION = 'ef257555e9';
const CORE = [
  './',
  './index.html',
  'manifest.webmanifest?v=ef257555e9',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'css/base.css?v=ef257555e9',
  'css/icons.css?v=ef257555e9',
  'css/app.css?v=ef257555e9',
  'css/site.css?v=ef257555e9',
  'data/practical-db.js?v=ef257555e9',
  'data/schedule.js?v=ef257555e9',
  'js/app.js?v=ef257555e9',
  'js/calc.js?v=ef257555e9',
  'js/theory.js?v=ef257555e9',
  'js/written.js?v=ef257555e9',
  'js/tools.js?v=ef257555e9',
  'js/guide.js?v=ef257555e9',
  'js/today.js?v=ef257555e9',
  'js/nav.js?v=ef257555e9',
  'js/maldda.js?v=ef257555e9',
  'js/config.js?v=ef257555e9',
  'js/pwa.js?v=ef257555e9',
  'js/jobs.js?v=ef257555e9',
  'fonts/fa-1-2315c20416.woff2',
  'fonts/fa-2-a1032c5aab.woff2',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/og-image.png'
];
const CACHE = 'cn-' + VERSION;
const CDN_CACHE = 'cn-cdn-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('cn-') && k !== CACHE && k !== CDN_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // 페이지: 인터넷이 되면 항상 최신(브라우저 캐시를 건너뛰고 서버에 확인), 안 되면 저장해 둔 페이지
    //  - GitHub Pages는 페이지를 10분간 캐시하라고 알려 주므로, 그대로 두면 업데이트 직후 옛 화면 + 새 코드가 섞일 수 있음
    if (req.mode === 'navigate') {
      let fresh = req;
      try { fresh = new Request(req, { cache: 'no-cache' }); } catch (err) { /* 오래된 브라우저: 기본 요청 사용 */ }
      // 저장할 이름: 첫 화면은 ./index.html, 글 모음(guide/)은 자기 주소 그대로 (한 번 읽은 글은 인터넷 없이도 열림)
      const base = new URL('./', self.location).pathname;
      const key = url.pathname === base || url.pathname === base + 'index.html' ? './index.html' : url.pathname;
      e.respondWith(
        fetch(fresh).then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
          return res;
        }).catch(() => caches.match(key).then((hit) => hit || (key === './index.html' ? Response.error() : Response.redirect(new URL('./', self.location).href))))   // 읽은 적 없는 글은 첫 화면으로
      );
      return;
    }
    // 파일: 주소에 버전(?v=)이 붙어 있으므로 캐시 우선
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // 글꼴·수식(CDN): 한 번 받으면 저장해 두고 재사용
  if (/(^|\.)cdn\.jsdelivr\.net$|(^|\.)fonts\.googleapis\.com$|(^|\.)fonts\.gstatic\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.open(CDN_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      })))
    );
  }
});

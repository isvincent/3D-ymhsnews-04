/* 梅高新聞時光膠囊館 Service Worker
 * - 網站本身（HTML/CSS/JS/資料）：網路優先，離線時改用快取 → 上線永遠是最新版
 * - CDN 函式庫（jsDelivr，網址含版本號）：快取優先
 * - Google Drive 的 PDF 預覽不經過這裡（跨網域 iframe），離線時無法閱讀原件
 * VERSION 由 GitHub Actions 部署時自動換成 commit 編號。
 */
const VERSION = '__SW_VERSION__';
const SHELL_CACHE = `ymhs-shell-${VERSION}`;
const LIB_CACHE = 'ymhs-libs-v1';

const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'src/main.js',
  'src/config.js',
  'src/data.js',
  'src/util.js',
  'src/world.js',
  'src/studio.js',
  'src/people.js',
  'src/capsules.js',
  'src/ui.js',
  'src/audio.js',
  'src/physics.js',
  'src/pwa.js',
  'data/news.json',
  'assets/emblem.jpg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

const LIBS = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js',
  'https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    // 函式庫盡量預先快取，失敗不影響安裝
    const libs = await caches.open(LIB_CACHE);
    await Promise.allSettled(LIBS.map((u) => libs.match(u).then((hit) => hit || libs.add(u))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('ymhs-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    e.respondWith(networkFirst(req, SHELL_CACHE));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(cacheFirst(req, LIB_CACHE));
    return;
  }
  if (url.hostname === 'script.google.com' || url.hostname.endsWith('googleusercontent.com')) {
    e.respondWith(networkFirst(req, SHELL_CACHE));
  }
  // 其他（例如 Google Drive 預覽）直接走網路
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(stripQuery(req), res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(stripQuery(req), { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const home = await cache.match('index.html') || await cache.match('./');
      if (home) return home;
    }
    throw err;
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

// news.json?t=123 之類的防快取參數，存進快取時拿掉，離線才找得到
function stripQuery(req) {
  const u = new URL(req.url);
  if (u.origin !== location.origin || !u.search) return req;
  return new Request(u.origin + u.pathname);
}

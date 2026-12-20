/* 猫暴力 · Service Worker：核心资源预缓存，离线可打开
   注意：改了 index.html 里的 ?v= 版本号时，同步更新下面的 PRECACHE 列表 */
const CACHE = "maobaoli-v2";
const PRECACHE = [
  "./",
  "index.html",
  "css/style.css?v=20261220-2",
  "js/main.js?v=20261220-2",
  "stray.html",
  "css/stray.css?v=20261220-2",
  "js/stray.js?v=20261220-4",
  "lang/en.js",
  "manifest.webmanifest",
  "assets/favicon.svg",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/cat/webp/photo-6-portrait-899.webp",
  "assets/cat/webp/photo-1-box-480.webp",
  "assets/cat/webp/photo-2-walk-480.webp",
  "assets/cat/webp/photo-3-laptop-480.webp",
  "assets/cat/webp/photo-4-selfie-480.webp",
  "assets/cat/webp/photo-5-grumpy-480.webp",
  "assets/cat/webp/photo-6-portrait-480.webp",
  "assets/cat/webp/photo-7-yawn-480.webp",
  "assets/cat/webp/photo-8-lean-480.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 跨域（字体、计数服务）不拦截

  if (req.mode === "navigate") {
    /* 页面：网络优先，失败回退缓存 */
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("index.html", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  /* 同源静态资源：缓存优先，未命中再请求并写入缓存 */
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

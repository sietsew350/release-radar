// Release Radar service worker: app shell offline, data always fresh when online.
const VERSION = "rr-v14";
const SHELL = ["./", "index.html"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first, cache as fallback (page and data); cache first for fonts.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  // leave icons and manifest to the browser (iOS fetches them for the home screen)
  if (/\/icons\/|\.webmanifest$|version\.json$/.test(url.pathname)) return;

  if (isFont) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
      return res;
    })));
    return;
  }

  // "no-cache": always ask GitHub whether there is a newer version (skips the 10-minute browser cache)
  e.respondWith(
    fetch(req, {cache: "no-cache"}).then(res => {
      if (res.ok) {
        const copy = res.clone();
        // store data under a stable key so "no-store" fetches still have an offline copy
        caches.open(VERSION).then(c => c.put(url.pathname.endsWith("releases.json") ? "data/releases.json" : req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(url.pathname.endsWith("releases.json") ? "data/releases.json" : req, {ignoreSearch: true})
        .then(hit => hit || caches.match("index.html"))
    )
  );
});

// Release Radar service worker: app shell offline, data always fresh when online.
const VERSION = "rr-v22";
const SHELL = ["./", "index.html"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== "rr-state").map(k => caches.delete(k))))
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

  // logo's en de scanner-bibliotheek: meteen uit de cache, op de achtergrond verversen
  if (/\/(logos|vendor)\//.test(url.pathname)) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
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

// ---------- meldingen ----------
const nm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\b(19|20)\d\d\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const state = () => caches.open("rr-state").then(c => c.match("state")).then(r => r ? r.json() : {}).catch(() => ({}));
const list = (a, f, max = 3) => a.slice(0, max).map(f).join(" · ") + (a.length > max ? ` · +${a.length - max}` : "");
const plural = (n, one, more) => n + " " + (n === 1 ? one : more);

const compose = (p, st) => {
  if (p.k === "test") return {title: "Release Radar", body: "Testmelding: je meldingen werken 🍺", url: "./#nieuw"};
  if (p.k === "today") return {title: p.i.length === 1 ? "Vandaag: " + p.i[0][1] : "Vandaag op de agenda", body: p.i.length === 1 ? p.i[0][2] : list(p.i, x => x[1]), url: "./#kalender"};
  const n = p.n || [], c = p.c || [], s = p.s || [], fav = new Set(st.fav || []), names = new Set(st.names || []);
  const hit = x => fav.has(x[0]) || names.has(nm(x[1] + " " + x[2]));
  const seen = new Set(), wl = [...n, ...s].filter(x => hit(x) && !seen.has(x[0]) && seen.add(x[0]));
  const nN = p.nn || n.length, nC = p.nc || c.length;
  const parts = [];
  if (nN) parts.push(plural(nN, "nieuwe release", "nieuwe releases"));
  if (nC) parts.push(plural(nC, "nieuwe drop", "nieuwe drops"));
  if (wl.length) return {title: "Op je verlanglijst: nu te koop", body: list(wl, x => x[1] + " " + x[2] + (x[3] ? " bij " + x[3] : "")) + (parts.length ? "\n+ " + parts.join(" en ") : ""), url: "./#nieuw"};
  if (parts.length) return {title: parts.join(" en "), body: list([...n.map(x => x[2] + " (" + x[1] + ")"), ...c.map(x => x[1])], x => x, 4), url: nN ? "./#nieuw" : "./#kalender"};
  return {title: "Weer te koop", body: list(s, x => x[1] + " " + x[2] + (x[3] ? " bij " + x[3] : "")), url: "./#alle"};
};

self.addEventListener("push", e => {
  let p = {};
  try { p = e.data ? e.data.json() : {} } catch (_) {}
  e.waitUntil(state().then(st => {
    const m = compose(p, st);
    return self.registration.showNotification(m.title, {body: m.body, tag: p.k || "rr", data: {url: m.url}, icon: "icons/rr-192.png"});
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(clients.matchAll({type: "window", includeUncontrolled: true}).then(cs => {
    for (const c of cs) { if ("focus" in c) { if ("navigate" in c) c.navigate(url).catch(() => {}); return c.focus() } }
    return clients.openWindow(url);
  }));
});

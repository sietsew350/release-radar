// Goesting: werkt ook offline. Raakt alleen eigen caches aan (Release Radar draait op hetzelfde adres).
const V = "goesting-v1";
const BASIS = ["./", "style.css", "app.js", "logica.js", "data/uitstappen.json", "data/weetjes.json", "data/planten.json", "img/heide.webp", "img/vaart.webp", "img/bier.webp", "img/planten.webp"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(BASIS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("goesting-") && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  const bewaar = res => { if (res.ok) { const k = res.clone(); caches.open(V).then(c => c.put(r, k)); } return res; };
  if (font || /\/img\//.test(u.pathname)) { e.respondWith(caches.match(r).then(h => h || fetch(r).then(bewaar))); return; }
  e.respondWith(fetch(r, {cache: "no-cache"}).then(bewaar).catch(() => caches.match(r, {ignoreSearch: true}).then(h => h || (r.mode === "navigate" ? caches.match("./") : Response.error()))));
});

// Goesting als losse app: werkt ook offline. Raakt alleen eigen caches aan.
const V = "goestingapp-v1";
const BASIS = ["./", "style.css", "app.js", "logica.js", "lokaal.js", "basis.json", "icoon-180.png", ...["gent", "heide", "heuvel", "namib", "planten", "vaart", "vlas", "zee", "zwin", "planten-s", "gent-g", "heide-g", "vaart-g", "vlas-g", "zee-g", "zwin-g"].map(n => `img/${n}.webp`)];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(BASIS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("goestingapp-") && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url); if (r.method !== "GET") return;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (u.origin !== location.origin && !font) return;
  const bewaar = res => { if (res.ok) { const k = res.clone(); caches.open(V).then(c => c.put(r, k)); } return res; }, uit = () => caches.match(r, {ignoreSearch: true}).then(h => h || (r.mode === "navigate" ? caches.match("./") : undefined));
  if (font || /\/img\//.test(u.pathname)) return e.respondWith(caches.match(r).then(h => h || fetch(r).then(bewaar)));
  // Eerst het net, maar na 2,5 seconden trage verbinding de bewaarde versie.
  e.respondWith((async () => {
    const net = fetch(r, {cache: "no-cache"}).then(bewaar), oud = new Promise(k => setTimeout(() => uit().then(h => h && k(h)), 2500));
    try { return await Promise.race([net, oud]); } catch { return (await uit()) || Response.error(); }
  })());
});

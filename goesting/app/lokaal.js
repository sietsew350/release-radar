// Losse app: gegevens staan op het toestel zelf. Doet zich voor als dezelfde databank die app.js verwacht.
const P = "goesting:", BASIS = {}, luisteraars = [], lees = k => { try { return JSON.parse(localStorage.getItem(P + k)); } catch { return null; } };
const schrijf = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
const sleutels = () => Object.keys(localStorage).filter(k => k.startsWith(P + "d/")).map(k => k.slice(P.length + 2));
const vrij = () => lees("vrij") || [];
const vandaag = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function doc(pad) {
  const eigen = lees("d/" + pad); if (eigen?.__weg) return null; const b = BASIS[pad];
  if (b?.voorraad && !eigen && !vrij().includes(pad)) return null; if (!b && !eigen) return null; const {voorraad, ...rest} = {...b, ...eigen}; return rest;
}
const van = s => [...new Set([...Object.keys(BASIS), ...sleutels()])].filter(p => p.startsWith(s + "/")).map(p => ({id: p.slice(s.length + 1), d: doc(p)})).filter(x => x.d).map(x => ({id: x.id, data: () => x.d}));
const meld = s => luisteraars.filter(l => l.s === s).forEach(l => l.f({docs: van(s), metadata: {fromCache: false}}));
const db = {
  doc: pad => ({
    async set(v) { schrijf("d/" + pad, v); meld(pad.split("/")[0]); },
    async update(v) { schrijf("d/" + pad, {...(lees("d/" + pad) || {}), ...v}); meld(pad.split("/")[0]); },
    async delete() { if (BASIS[pad]) schrijf("d/" + pad, {__weg: true}); else localStorage.removeItem(P + "d/" + pad); meld(pad.split("/")[0]); }
  }),
  collection: s => ({onSnapshot(f) { luisteraars.push({s, f}); queueMicrotask(() => f({docs: van(s), metadata: {fromCache: false}})); return () => {}; }})
};
const haal = async vers => { const r = await fetch("basis.json", {cache: vers ? "reload" : "no-cache"}); if (!r.ok) throw 0; Object.assign(BASIS, await r.json()); };
// De persoonlijke startlink: alles na # blijft op het toestel en gaat nooit naar een server.
async function invoer() {
  const m = /^#start=([\w-]+)$/.exec(location.hash); if (!m) return; history.replaceState(null, "", location.pathname + location.search);
  const merk = m[1].length + m[1].slice(-24); if (lees("start") === merk) return;
  const b = Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), o = JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  for (const [k, v] of Object.entries(o)) if (/^[a-z]+\/[\w-]{1,40}$/.test(k) && lees("d/" + k) === null) schrijf("d/" + k, v);
  schrijf("start", merk);
}
window.goestingLokaal = {
  // Haalt hoogstens vier nieuwe uitstappen uit de voorraad op GitHub: twee voor droog weer, twee voor regen.
  async nieuw() {
    await haal(true); const klaar = Object.keys(BASIS).filter(p => BASIS[p].voorraad && !vrij().includes(p) && !lees("d/" + p) && !(BASIS[p].tot && BASIS[p].tot < vandaag())), uit = ["droog", "nat"].flatMap(w => klaar.filter(p => BASIS[p].weer === w).slice(0, 2));
    schrijf("vrij", [...vrij(), ...uit]); for (const p of uit) schrijf("d/" + p, {nieuw: vandaag(), gezocht: true}); meld("uitstappen"); return uit.length;
  },
  async backup() {
    const tekst = JSON.stringify({goesting: 1, op: vandaag(), vrij: vrij(), docs: Object.fromEntries(sleutels().map(k => [k, lees("d/" + k)]))}), f = new File([tekst], `goesting-${vandaag()}.json`, {type: "application/json"});
    if (navigator.canShare?.({files: [f]})) return navigator.share({files: [f]});
    const a = Object.assign(document.createElement("a"), {href: URL.createObjectURL(f), download: f.name}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async terug(f) {
    const o = JSON.parse(await f.text()); if (o?.goesting !== 1 || typeof o.docs !== "object") throw 0; const in1 = Object.entries(o.docs).filter(([k, v]) => /^[a-z]+\/[\w-]{1,40}$/.test(k) && v && typeof v === "object"); if (!in1.length) throw 0;
    sleutels().forEach(k => localStorage.removeItem(P + "d/" + k)); in1.forEach(([k, v]) => schrijf("d/" + k, v)); schrijf("vrij", Array.isArray(o.vrij) ? o.vrij : []); ["uitstappen", "planten", "reizen", "lijst", "agenda", "weetjes"].forEach(meld);
  }
};
const start = (async () => { try { await invoer(); } catch {} await haal(); navigator.storage?.persist?.(); return db; })();
window.claude = {use: n => n === "db" ? start : Promise.resolve(null)};
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

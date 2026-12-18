// Rekenwerk zonder scherm, zodat het te testen is (zie test.mjs).
export const DAG = 864e5;
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const vanIso = s => { const [j, m, d] = s.split("-").map(Number); return new Date(j, m - 1, d); };
export const dagenTussen = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAG);
export const dagNr = d => dagenTussen(new Date(2026, 11, 18), d);
export const weetjeVan = (lijst, d) => lijst[((dagNr(d) % lijst.length) + lijst.length) % lijst.length];
// Drie uitstappen per dag, elk met een ander beeld; wat jullie allebei willen en wat de ander aanstipte staat er altijd bij, vooraan.
export function kies(alle, weer, d, staat, n = 3) {
  const open = alle.filter(u => u.weer === weer && (!u.tot || u.tot >= iso(d)) && !staat.geweest.some(g => g.id === u.id));
  const samen = open.filter(u => staat.ik[u.id] && staat.zij[u.id]);
  const wens = open.filter(u => staat.zij[u.id] && !staat.ik[u.id]);
  const rest = open.filter(u => !samen.includes(u) && !wens.includes(u));
  const s = Math.abs(dagNr(d)), uit = [...samen, ...wens], beeld = new Set(uit.map(u => u.img));
  const draai = rest.map((u, i) => rest[(i + s * 2) % rest.length]);
  for (const u of draai) if (uit.length < n && !beeld.has(u.img)) { uit.push(u); beeld.add(u.img); }
  for (const u of draai) if (uit.length < n && !uit.includes(u)) uit.push(u);
  return uit;
}
export const isWinter = d => d.getMonth() >= 10 || d.getMonth() <= 1;
export const interval = (p, f, d) => Math.max(2, Math.round((isWinter(d) ? p.winter : p.zomer) * (f || 1)));
// Dagen tot de volgende controle; null = nog nooit ingevuld.
export function plantOver(p, s, d) { if (!s || !s.w) return null; return interval(p, s.f, d) + (s.uitstel || 0) - dagenTussen(vanIso(s.w), d); }
export function plantAntwoord(p, s, antw, d) {
  const n = {...(s || {})}; let f = n.f || 1;
  if (antw === "nat") { f = Math.min(1.8, f * 1.1); if (!n.w) n.w = iso(d); n.f = f; n.uitstel = dagenTussen(vanIso(n.w), d) + 3 - interval(p, f, d); return n; }
  if (antw === "kurk") f = Math.max(.6, f * .85);
  n.f = f; n.w = iso(d); delete n.uitstel; return n;
}
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const u64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
export const pak = o => b64(JSON.stringify(o));
export function open(s) { try { const o = JSON.parse(u64(s)); return o && typeof o === "object" && !Array.isArray(o) ? o : null; } catch { return null; } }
export function leesLink(t) { const m = /#(hart|start)=([\w-]+)/.exec(t || ""); if (!m) return null; const o = open(m[2]); return o && {soort: m[1], data: o}; }
const tekst = (x, n = 120) => typeof x === "string" ? x.slice(0, n) : "";
const datum = x => /^\d{4}-\d\d-\d\d$/.test(x || "") ? x : "";
export function schoon(o) {
  const idx = x => Object.fromEntries(Object.entries(x && typeof x === "object" ? x : {}).filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && v).map(([k]) => [k, 1]));
  const rij = (x, f) => (Array.isArray(x) ? x : []).slice(0, 300).map(f).filter(Boolean);
  const pl = {}; for (const [k, v] of Object.entries(o.planten || {})) if (/^[a-z0-9-]{1,40}$/.test(k) && v && datum(v.w)) pl[k] = {w: v.w, ...(v.f > .5 && v.f < 2 ? {f: +v.f} : {}), ...(Number.isInteger(v.uitstel) ? {uitstel: v.uitstel} : {})};
  return {ik: idx(o.ik), zij: idx(o.zij), volg: idx(o.volg), planten: pl,
    reizen: rij(o.reizen, r => r && tekst(r.naam) && {naam: tekst(r.naam), van: datum(r.van), tot: datum(r.tot), nota: tekst(r.nota, 200)}),
    geweest: rij(o.geweest, g => g && tekst(g.naam) && {naam: tekst(g.naam), ...(tekst(g.id) ? {id: tekst(g.id, 40)} : {})}),
    geproefd: rij(o.geproefd, b => tekst(b)).filter(Boolean)};
}
export function voegSamen(a, b) {
  const u = (x, y, k) => [...x, ...y.filter(i => !x.some(j => k(j).toLowerCase() === k(i).toLowerCase()))];
  return {ik: {...a.ik, ...b.ik}, zij: {...a.zij, ...b.zij}, volg: {...a.volg, ...b.volg}, planten: {...b.planten, ...a.planten}, reizen: u(a.reizen, b.reizen, r => r.naam), geweest: u(a.geweest, b.geweest, g => g.naam), geproefd: u(a.geproefd, b.geproefd, x => x)};
}
const weg = /uitverkocht|niet meer|nakijken/i;
export function bieren(d, vandaag) {
  const t = iso(vandaag), grens = iso(new Date(vandaag.getTime() + 75 * DAG));
  const agenda = (d.calendar || []).filter(c => c.sort && (c.sort >= t || /elke dag/i.test(c.when || "")) && c.sort <= grens).sort((a, b) => a.sort < b.sort ? -1 : 1);
  const smaak = r => (r.t || []).includes("smaak") ? 0 : (r.t || []).includes("ltd") ? 1 : 2;
  const nieuw = (d.releases || []).filter(r => r.shop && /^https:\/\//.test(r.shop.u || "") && !weg.test(r.stock || "")).sort((a, b) => (b.date || "").localeCompare(a.date || "") || smaak(a) - smaak(b));
  return {agenda, nieuw};
}

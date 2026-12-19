// Rekenwerk zonder scherm (getest met node test.mjs).
export const DAG = 864e5;
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const vanIso = s => { const [j, m, d] = s.split("-").map(Number); return new Date(j, m - 1, d); };
export const isDatum = s => /^(19|20)\d\d-\d\d-\d\d$/.test(s || "");
export const plusDagen = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dagenTussen = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAG);
export const dagNr = d => dagenTussen(new Date(2026, 11, 18), d);
const mod = (n, l) => ((n % l) + l) % l;
export const opDag = (lijst, n) => lijst[mod(n, lijst.length)];
// Het weetje van de dag. Heb je er zelf toegevoegd, dan komt er elke zondag één van jou aan bod.
export const weetjeVan = (vast, eigen, d) => eigen.length && (d.getDay() === 0 || !vast.length) ? opDag(eigen, Math.floor(dagNr(d) / 7)) : vast.length ? opDag(vast, dagNr(d)) : null;
// Extra weetjes beginnen halverwege de lijst, zodat ze de komende ochtenden niet verklappen.
export const extraWeetje = (vast, d, n) => opDag(vast, dagNr(d) + Math.floor(vast.length / 2) + n * 7);

export const open = (u, d) => !u.weg && !u.geweest && (!u.tot || u.tot >= iso(d));
// Drie ideeën per week: eerst jullie hartjes, daarna schuift de lijst elke week op tot alles geweest is.
export function kies(alle, weer, d, n = 3) {
  const l = alle.filter(u => u.weer === weer && open(u, d)).sort((a, b) => a.id < b.id ? -1 : 1), p = u => (u.ik ? 1 : 0) + (u.zij ? 1 : 0);
  const uit = l.filter(p).sort((a, b) => p(b) - p(a)), groep = new Map(), rest = [];
  for (const u of l) if (!p(u)) groep.set(u.img, [...(groep.get(u.img) || []), u]);
  while ([...groep.values()].some(g => g.length)) for (const g of groep.values()) if (g.length) rest.push(g.shift());
  const nodig = Math.min(Math.max(1, n - uit.length), rest.length), s = Math.floor(dagNr(d) / 7) * nodig;
  for (let i = 0; i < nodig; i++) uit.push(opDag(rest, s + i));
  return uit;
}

// Reizen. Zonder terugdatum rekenen we op drie weken.
export const einde = r => isDatum(r.tot) ? r.tot : isDatum(r.van) ? iso(plusDagen(vanIso(r.van), 21)) : "";
export const voorbij = (r, d) => !!r.geweest || (!!einde(r) && einde(r) < iso(d));
export const bezigMet = (r, d) => !voorbij(r, d) && isDatum(r.van) && r.van <= iso(d);
// De planregel van één dag: "Wo 30: York" hoort bij de 30ste.
export const planVan = (r, d) => { for (const x of String(r.plan || "").split("\n")) { const m = /^\s*[a-z]{0,10}\.?\s*(\d{1,2})\b[^:]{0,12}:\s*(.+)$/i.exec(x); if (m && +m[1] === d.getDate()) return m[2]; } return ""; };

// Planten. Het ritme loopt geleidelijk van winter naar zomer, zonder sprong op de eerste van de maand.
const ZOMER = [0, 0, .4, .8, 1, 1, 1, 1, .8, .4, 0, 0];
export const aandeel = d => { const m = d.getMonth(), x = (d.getDate() - 15) / 30, b = ZOMER[mod(m + (x < 0 ? -1 : 1), 12)]; return ZOMER[m] + (b - ZOMER[m]) * Math.abs(x); };
export const basis = (p, d) => p.winter + (p.zomer - p.winter) * aandeel(d);
export const interval = (p, d) => Math.max(2, Math.round(basis(p, d) * (p.f || 1)));
export const over = (p, d) => isDatum(p.later) ? dagenTussen(d, vanIso(p.later)) : isDatum(p.w) ? interval(p, vanIso(p.w)) - dagenTussen(vanIso(p.w), d) : 0;
export const mesttijd = d => d.getMonth() >= 3 && d.getMonth() <= 8;
// Antwoord op "hoe voelt de aarde". Leert alleen bij als het antwoord iets zegt over het ritme.
export function giet(p, antw, d) {
  let f = p.f || 1; const sinds = isDatum(p.w) ? dagenTussen(vanIso(p.w), d) : 0, leer = isDatum(p.w) && !p.gok;
  if (antw === "nat") { if (leer) f = Math.min(1.8, Math.max(f, (sinds + 1) / basis(p, vanIso(p.w)))); return {f, later: iso(plusDagen(d, 3))}; }
  if (antw === "kurk" && leer && sinds <= interval(p, vanIso(p.w)) + 2) f = Math.max(.6, f * .9);
  return {f, w: iso(d), later: "", gok: false};
}
// Mest alleen in het groeiseizoen, en niet in de eerste acht weken na het verpotten (verse grond voedt zelf).
export const mestNodig = (p, d) => mesttijd(d) && p.mest > 0 && !(isDatum(p.verpotOp) && dagenTussen(vanIso(p.verpotOp), d) < 56) && (!isDatum(p.m) || dagenTussen(vanIso(p.m), d) >= p.mest);

// Google Agenda naar eenvoudige afspraken.
export const vanGoogle = lijst => (lijst || []).filter(e => e && e.status !== "cancelled" && e.start).map(e => {
  const heel = !!e.start.date, a = String(e.start.date || e.start.dateTime || ""), b = String(e.end?.date || e.end?.dateTime || a), datum = a.slice(0, 10); if (!isDatum(datum)) return null;
  const tot = heel && isDatum(b.slice(0, 10)) ? iso(plusDagen(vanIso(b.slice(0, 10)), -1)) : datum;
  return {id: String(e.id || ""), titel: String(e.summary || "Afspraak").slice(0, 120), datum, uur: heel ? "" : a.slice(11, 16), tot: tot > datum ? tot : "", plek: String(e.location || "").slice(0, 120), url: /^https:\/\//.test(e.htmlLink || "") ? e.htmlLink : ""};
}).filter(Boolean);

const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const hartLink = ids => "https://sietsew350.github.io/release-radar/goesting/#hart=" + b64(JSON.stringify({ik: Object.fromEntries(ids.map(i => [i, 1]))}));
export function leesHart(t) {
  const m = /#hart=([\w-]+)/.exec(t || ""); if (!m) return null;
  try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); return Object.keys(o.ik || {}).filter(k => /^[a-z0-9-]{1,40}$/.test(k)); } catch { return null; }
}

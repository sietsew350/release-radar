// Release Radar - datacheck voor data/releases.json (draait gratis als GitHub Action bij elke wijziging)
// Fouten (de app kan de data niet goed tonen) laten de controle falen; waarschuwingen tonen wat best nagekeken wordt.
// Gebruik: node tools/check-data.mjs [pad]   (vandaag = UTC-datum, of TODAY=JJJJ-MM-DD)
import {readFileSync, existsSync} from "node:fs";

const file = process.argv[2] || "data/releases.json";
const today = process.env.TODAY || new Date().toISOString().slice(0, 10);
const errs = [], warns = [];
const err = (w, m) => errs.push(`${w}: ${m}`), warn = (w, m) => warns.push(`${w}: ${m}`);
const days = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
const DATE = /^\d{4}-\d{2}-\d{2}$/, NONE = /^[–-]$/;
const okDate = s => DATE.test(s) && !isNaN(new Date(s + "T00:00:00Z"));

let D;
try { D = JSON.parse(readFileSync(file, "utf8")) } catch (e) { console.log(`::error::${file} is geen geldige JSON: ${e.message}`); process.exit(1) }
if (!Array.isArray(D.releases)) err(file, "lijst 'releases' ontbreekt");
if (!Array.isArray(D.calendar)) err(file, "lijst 'calendar' ontbreekt");
if (D.updated && !okDate(String(D.updated).slice(0, 10))) err(file, `'updated' is geen datum: ${D.updated}`);

const ids = new Set(), names = new Map(), shorts = new Map();
for (const [i, r] of (D.releases || []).entries()) {
  const w = r && r.id ? `release ${r.id}` : `release #${i + 1}`;
  if (!r || typeof r !== "object") { err(w, "geen object"); continue }
  for (const k of ["id", "b", "n"]) if (!r[k] || typeof r[k] !== "string") err(w, `verplicht veld '${k}' ontbreekt`);
  if (ids.has(r.id)) err(w, "dubbele id"); ids.add(r.id);
  const nk = `${r.b}|${r.n}`.toLowerCase(); if (names.has(nk)) warn(w, `zelfde brouwerij en naam als ${names.get(nk)}`); else names.set(nk, r.id);
  if (r.s) { if (shorts.has(r.s)) warn(w, `korte code '${r.s}' ook bij ${shorts.get(r.s)}`); else shorts.set(r.s, r.id) }
  for (const k of ["abv", "vol", "price", "ut", "stock", "dateLabel"]) if (r[k] != null && typeof r[k] !== "string") err(w, `'${k}' moet tekst zijn`);
  if (r.abv && !NONE.test(r.abv) && !/^\d{1,2}(,\d{1,2})?%$/.test(r.abv) && !/^\d{1,2}(,\d)?\s*[–-]\s*\d{1,2}(,\d)?%$/.test(r.abv)) warn(w, `alcohol in een ongewone vorm: '${r.abv}' (verwacht bv. 8,5%)`);
  if (r.price && !NONE.test(r.price) && !/€\s?\d/.test(r.price)) warn(w, `prijs zonder bedrag in euro: '${r.price}'`);
  if (r.price && /(bak|pack|×|x\s*\d|\d\s*x|doos|magnums)/i.test(r.price)) warn(w, `prijs is voor meerdere flessen ('${r.price}'): sortering en kelderwaarde rekenen per stuk`);
  if (r.vol && /magnum/i.test(r.vol)) warn(w, `inhoud 'magnum': schrijf liever '150 cl'`);
  if (r.date && !okDate(r.date)) err(w, `datum ongeldig: '${r.date}'`);
  else if (r.date && days(r.date, today) > 270) warn(w, `uitgebracht op ${r.date}, meer dan 9 maanden geleden: nog een nieuwe release, of vast gamma?`);
  if (r.checked && !okDate(r.checked)) err(w, `'checked' ongeldig: '${r.checked}'`);
  else if (r.checked && days(r.checked, today) > 7) warn(w, `voorraad en prijs laatst nagekeken op ${r.checked} (${days(r.checked, today)} dagen geleden)`);
  if (r.t && !Array.isArray(r.t)) err(w, "'t' (labels) moet een lijst zijn");
  if (r.shop) {
    if (r.shop.u && !/^https:\/\//.test(r.shop.u)) err(w, `winkellink niet via https: ${r.shop.u}`);
    if (r.shop.p && r.price && !NONE.test(r.price) && !NONE.test(r.shop.p)) {
      const a = parseFloat(String(r.price).replace(/[^\d,]/g, "").replace(",", ".")), b = parseFloat(String(r.shop.p).replace(/[^\d,]/g, "").replace(",", "."));
      if (a && b && Math.abs(a - b) / Math.min(a, b) > 0.5) warn(w, `prijs '${r.price}' en winkelprijs '${r.shop.p}' verschillen sterk`);
    }
  }
  for (const k of ["url", "u"]) if (r[k] && !/^https:\/\//.test(r[k])) err(w, `link niet via https: ${r[k]}`);
  if (r.local && D.local && !D.local[r.local]) err(w, `local-sleutel '${r.local}' bestaat niet`);
}

const cids = new Set();
for (const [i, c] of (D.calendar || []).entries()) {
  const w = c && c.id ? `kalender ${c.id}` : `kalender #${i + 1}`;
  for (const k of ["id", "when", "sort", "title"]) if (!c[k]) err(w, `verplicht veld '${k}' ontbreekt`);
  if (cids.has(c.id)) err(w, "dubbele id"); cids.add(c.id);
  if (c.sort && !okDate(c.sort)) err(w, `'sort' ongeldig: '${c.sort}'`);
  if (c.date && !okDate(c.date)) err(w, `'date' ongeldig: '${c.date}'`);
  if (c.url && !/^https:\/\//.test(c.url)) err(w, `link niet via https: ${c.url}`);
  const end = c.date || (/^\d{1,2}\b/.test(c.when || "") ? c.sort : null);
  if (end && okDate(end) && days(end, today) > 0) warn(w, `'${c.when}' is voorbij: bijwerken naar de volgende editie of weghalen`);
}

// hulpbestanden verwijzen alleen naar bestaande releases
for (const f of ["data/images.json", "data/prices.json"]) {
  if (!existsSync(f)) continue;
  try { const j = JSON.parse(readFileSync(f, "utf8")); const m = j.items || j; for (const k of Object.keys(m)) if (!/^(updated|items|v)$/.test(k) && !ids.has(k)) warn(f, `'${k}' hoort bij geen enkele release`) }
  catch (e) { err(f, `geen geldige JSON: ${e.message}`) }
}

for (const m of warns) console.log(`::warning::${m}`);
for (const m of errs) console.log(`::error::${m}`);
console.log(`${(D.releases || []).length} releases, ${(D.calendar || []).length} kalenderitems: ${errs.length} fouten, ${warns.length} waarschuwingen.`);
process.exit(errs.length ? 1 : 0);

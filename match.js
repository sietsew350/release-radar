/* Release Radar - Past bij jou
   Leert uit je eigen scores in het proefrek welke soorten bier, brouwerijen en sterktes je graag drinkt,
   en geeft elke release die je nog niet dronk een match in procent, met de redenen erbij.
   Rekent alles op je toestel; er gaat niets naar buiten. */
(() => {
  const RR = window.RR; if (!RR) return;
  const {drunk, num} = RR;
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  // stijlfamilies: uit de stijl, de naam en de labels van de release
  const FAM = [
    ["zuur", "geuze, lambiek en zuur", /\b(geuze|gueuze|lambi(c|ek)|kriek|framboise|oud bruin|oudbruin|flanders|vlaams rood|wild|sour|zuur|faro|coing|airelle|foeder)\b/],
    ["donker", "donker en zwaar", /\b(stout|porter|quadrupel|quad|dubbel|bruin|brown|barley ?wine|imperial|dark|donker|black|abt ?12|noel|kerst|christmas|winter)\b/],
    ["blond", "blond, tripel en IPA", /\b(tripel|triple|blond|blonde|ipa|neipa|pale ale|saison|pils|pilsner|lager|wit|witbier|golden|hop|hoppy)\b/],
    ["vat", "vatgerijpt", /\b(barrel|barrels|oak|oak aged|vat|vaten|\w+vaten|\w+vat|foeders?|\w+foeders?|eikenhout\w*|ba|whisky|whiskey|bourbon|cognac|armagnac|rum|port|wine|amarone|calvados|laphroaig|talisker|sherry)\b/]
  ];
  const TAG = {zuur: "zuur", donker: "donker", smaak: "blond"};
  // brouwerijen die (bijna) alleen zuur bier maken: de brouwerij zegt dan genoeg
  const SOURBREW = /\b(rodenbach|cantillon|3 fonteinen|drie fonteinen|boon|tilquin|oud beersel|girardin|de cam|hanssens|timmermans|lindemans|mort subite|boerenerf|verhaeghe|vandervelden|de oude cam|bokke)\b/;
  const LBL = Object.fromEntries(FAM.map(f => [f[0], f[1]]));
  const abvBand = v => { if (/\d\s*[–-]\s*\d/.test(String(v || ""))) return ""; const x = num(v); return isNaN(x) || !x ? "" : x < 6.5 ? "licht" : x < 9 ? "middel" : "zwaar" };
  const BAND = {licht: "lichtere bieren (onder 6,5%)", middel: "bieren van 6,5 tot 9%", zwaar: "zware bieren (9% en meer)"};
  const brewKey = b => norm(String(b || "").replace(/\(.*?\)/g, "").replace(/^(brouwerij|brasserie|brewery|abdij|abbaye)\s+/i, ""));
  const feats = b => {
    // stijl en naam bepalen de soort; de beschrijving alleen voor "vatgerijpt" (daar noemt ze soms andere bieren)
    const f = new Set(), txt = norm([b.style, b.n].filter(Boolean).join(" ")), desc = norm(b.d || "");
    FAM.forEach(([k, , re]) => { if (re.test(txt) || (k === "vat" && re.test(desc))) f.add("s:" + k) });
    if (SOURBREW.test(norm(b.b))) f.add("s:zuur");
    (b.t || []).forEach(t => TAG[t] && f.add("s:" + TAG[t]));
    const br = brewKey(b.b); if (br) f.add("b:" + br);
    const a = abvBand(b.abv); if (a) f.add("a:" + a);
    return f;
  };
  const MULT = {b: 1.2, s: 1, a: .5};

  // ---------- profiel ----------
  let cache = null, sig = "";
  const beerById = () => {
    const m = new Map();
    (RR.D ? RR.D.releases : []).forEach(r => m.set(r.id, r));
    (window.RRK ? RRK.beers() : []).forEach(b => { if (!m.has(b.id)) m.set(b.id, b) });
    return m;
  };
  const profile = () => {
    const s = Object.entries(drunk).map(([k, v]) => k + ":" + (v && v.s || "")).join("|") + (RR.D ? RR.D.releases.length : 0) + (window.RRK ? RRK.beers().length : 0);
    if (cache && s === sig) return cache;
    sig = s;
    const M = beerById(), rated = [];
    for (const [id, d] of Object.entries(drunk)) { const sc = d && num(d.s), b = M.get(id); if (b && sc) rated.push([b, sc]) }
    if (rated.length < 3) return cache = {n: rated.length, ok: false};
    const mu = rated.reduce((t, [, s]) => t + s, 0) / rated.length;
    const acc = new Map(), names = new Map();
    for (const [b, sc] of rated) for (const f of feats(b)) {
      const a = acc.get(f) || {sum: 0, n: 0, tot: 0}; a.sum += sc - mu; a.tot += sc; a.n++; acc.set(f, a);
      if (f[0] === "b" && !names.has(f)) names.set(f, String(b.b || "").replace(/\s*\(.*?\)/g, ""));
    }
    const w = new Map();
    // één bier is zwak bewijs: halve kracht
    acc.forEach((a, f) => w.set(f, {w: a.sum / (a.n + 1.5) * (a.n === 1 ? .5 : 1), avg: a.tot / a.n, n: a.n}));
    return cache = {ok: true, n: rated.length, mu, w, names};
  };
  const fmt = x => x.toFixed(1).replace(".", ",");
  const why = (f, x, p) => {
    const t = f.slice(2), k = f[0];
    const what = k === "b" ? (p.names.get(f) || t) : k === "s" ? LBL[t] : BAND[t];
    const how = `jij geeft gemiddeld ★ ${fmt(x.avg)}${x.n > 1 ? ` (${x.n} bieren)` : " (1 bier)"}`;
    return k === "b" ? `${what}: ${how}` : `${what[0].toUpperCase() + what.slice(1)}: ${how}`;
  };
  // match voor één release: null als je ze al dronk, of als het profiel er niets over weet
  const match = r => {
    if (!r || drunk[r.id]) return null;
    const p = profile(); if (!p.ok) return null;
    let d = 0, hits = [];
    for (const f of feats(r)) { const x = p.w.get(f); if (!x) continue; const c = x.w * MULT[f[0]]; d += c; hits.push([f, x, c]) }
    if (!hits.length) return null;
    const pct = Math.max(3, Math.min(97, Math.round(50 + 48 * Math.tanh(d / 1.1))));
    hits.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
    return {pct, up: hits.filter(h => h[2] > .02).map(h => why(h[0], h[1], p)), down: hits.filter(h => h[2] < -.02).map(h => why(h[0], h[1], p))};
  };
  window.RRX = {match, profile};
  if (RR.D && RR.renderAll) RR.renderAll();
})();

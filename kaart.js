/* Release Radar - In de buurt
   Pubs, cafés, brouwerijen en drankwinkels rond je locatie of rond een plaats, als lijst.
   Tik op een plek en ze opent in Google Maps (reviews, openingsuren, route).
   - plekken: Overpass API (OpenStreetMap-gegevens), binnen een straal rond het gekozen punt
   - plaats zoeken / naam van je locatie: Nominatim (OpenStreetMap)
   Je locatie gaat alleen naar die diensten; de app bewaart enkel de laatste plaats en je keuzes op je toestel. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const safeUrl = u => { u = String(u || "").trim(); if (!u) return ""; if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, ""); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : "" };
  // twee publieke Overpass-servers tegelijk; de snelste wint
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const KIND = {
    pub: {lbl: "Pubs & cafés", chip: "Cafés", one: "Pub / café", col: "#d98a1f", ico: '<path d="M6 4h10v3.5a5 5 0 0 1-10 0z"/><path d="M11 12.5V19M7.5 20h7"/>', g: "pubs"},
    brew: {lbl: "Brouwerijen", chip: "Brouwerijen", one: "Brouwerij", col: "#2f7d4a", ico: '<path d="M5 20V9l4-3v3l4-3v3l4-3v14z"/><path d="M9 15h2M13 15h2"/>', g: "breweries"},
    shop: {lbl: "Drankwinkels", chip: "Winkels", one: "Drankwinkel", col: "#b5384f", ico: '<path d="M4 8h16l-1.5 12h-13z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', g: "liquor store"}
  };
  const RADII = [1, 3, 10];
  let st = {lat: null, lon: null, name: "", r: 3, mine: false, sort: "best", hideClosed: false, tp: {n: 4, km: 2, p: 2, stay: 45, start: "", end: "02:00"}, on: {pub: true, brew: true, shop: true}};
  try { const o = JSON.parse(localStorage.getItem("rr-near") || "null"); if (o) st = Object.assign(st, o, {on: Object.assign(st.on, o.on || {}), tp: Object.assign(st.tp, o.tp || {})}) } catch (e) {}
  // de geplande tocht hoort bij de plaats: bij herladen komt hij terug
  const keep = () => { st.tour = tour; try { localStorage.setItem("rr-near", JSON.stringify(st)) } catch (e) {} };
  let offAt = 0, places = [], built = false, busy = false, again = false, lastKey = "", tour = Array.isArray(st.tour) ? st.tour.slice(0, 8) : [];
  // bewaarde plaatsen: de laatste 6 zoektochten met hun plekken, zodat de lijst ook werkt met slecht bereik
  let SAVED = []; try { SAVED = JSON.parse(localStorage.getItem("rr-nearsaved") || "[]") } catch (e) {}
  const keepSaved = () => { try { localStorage.setItem("rr-nearsaved", JSON.stringify(SAVED)) } catch (e) { SAVED = SAVED.slice(0, 3); try { localStorage.setItem("rr-nearsaved", JSON.stringify(SAVED)) } catch (e2) {} } };
  const savedFor = key => SAVED.find(x => x.key === key);

  const ui = () => `<div class="wrap">
  <h2>In de buurt</h2>
  <p class="nb-intro" id="nbintro">Cafés, brouwerijen en drankwinkels rond jou of rond een plaats die je opzoekt. Tik op een plek om ze in Google Maps te openen.</p>
  <form class="nb-q" id="nbq" role="search"><input id="nbqi" type="search" placeholder="Plaats, bv. Gent of Brugge" aria-label="Zoek een plaats" autocomplete="off" enterkeyhint="search"><button type="submit">Zoek</button></form>
  <button type="button" class="nb-me" id="nbme"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.4"/></svg>Gebruik mijn locatie</button>
  <div class="nb-res" id="nbres" hidden></div>
  <div class="nb-saved" id="nbsaved"></div>
  <div id="nbbody"></div>
  <p class="small nb-src">Gegevens: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-bijdragers, ingevuld door vrijwilligers. Foto's: Wikimedia Commons, via Wikidata. Wat er geschonken wordt kan ontbreken of verouderd zijn; Google Maps toont de actuele openingsuren en reviews.</p>
</div>`;

  // ---------- OpenStreetMap ----------
  const kindOf = t => {
    if (t.craft === "brewery" || t.industrial === "brewery") return "brew";
    if (/^(pub|bar|biergarten)$/.test(t.amenity || "")) return "pub";
    if (/^(alcohol|beverages)$/.test(t.shop || "")) return "shop";
    return "";
  };
  const query = (lat, lon, m) => {
    const a = `(around:${m},${lat.toFixed(5)},${lon.toFixed(5)})`;
    return `[out:json][timeout:10];(nwr["amenity"~"^(pub|bar|biergarten)$"]${a};nwr["craft"="brewery"]${a};nwr["industrial"="brewery"]${a};nwr["microbrewery"="yes"]${a};nwr["shop"~"^(alcohol|beverages)$"]${a};);out center tags 500;`;
  };
  const overpass = q => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
    const one = u => fetch(u, {method: "POST", body: "data=" + encodeURIComponent(q), headers: {"Content-Type": "application/x-www-form-urlencoded"}, signal: ctl.signal}).then(r => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)));
    return Promise.any(OVERPASS.map(one)).finally(() => { clearTimeout(to); ctl.abort() });
  };
  // reserve: Nominatim (ook OpenStreetMap) zoekt per soort binnen een kader rond het punt; max. 1 verzoek per seconde
  const NQ = [["pub", x => x.category === "amenity" && /^(pub|bar|biergarten)$/.test(x.type)], ["bar", x => x.category === "amenity" && /^(pub|bar|biergarten)$/.test(x.type)], ["brewery", x => x.category === "craft" && x.type === "brewery" || x.category === "industrial" && x.type === "brewery"], ["off licence", x => x.category === "shop" && /^(alcohol|beverages)$/.test(x.type)]];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const nominatim = async (lat, lon, km, step, part, stop) => {
    const dLa = km / 111, dLo = km / (111 * Math.cos(lat * Math.PI / 180));
    const box = [lon - dLo, lat + dLa, lon + dLo, lat - dLa].map(v => v.toFixed(5)).join(",");
    const out = []; let okAny = false;
    for (let i = 0; i < NQ.length; i++) {
      if (i) await wait(1100);
      if (stop && stop.on) break;
      step && step(i);
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=50&extratags=1&addressdetails=1&bounded=1&accept-language=nl&viewbox=${box}&q=${encodeURIComponent(NQ[i][0])}`);
        if (!r.ok) continue; okAny = true;
        for (const x of await r.json()) if (NQ[i][1](x)) {
          const a = x.address || {}, t = Object.assign({}, x.extratags || {});
          t.name = x.name || t.name; t[x.category] = x.type;
          if (a.road) t["addr:street"] = a.road; if (a.house_number) t["addr:housenumber"] = a.house_number;
          t["addr:city"] = a.village || a.town || a.city || a.hamlet || "";
          out.push({type: x.osm_type, id: x.osm_id, lat: +x.lat, lon: +x.lon, tags: t});
        }
        if (part && !(stop && stop.on)) part({elements: out.slice()});
      } catch (e) { if (!okAny && i === 0) throw e }
    }
    if (!okAny) throw new Error("nominatim");
    return {elements: out};
  };
  const split = v => String(v || "").split(/\s*;\s*/).map(s => s.trim()).filter(x => x && !/^(various|varies|yes|no|none|unknown|diverse|divers|verschillende|several|multiple|independent)$/i.test(x));
  // lokaal-score: een schatting op 5 uit OpenStreetMap-kenmerken, geen reviews.
  // In België staan veel gewone cafés als "bar" in OSM: dat geeft dus geen minpunt.
  // Hoog = klassieke buurtkroeg (pub, oude naam, darts/biljart, real ale, open overdag); laag = keten, cocktail-, lounge- of rooftopbar.
  const OLD = /(?<![\p{L}\p{N}])(caf[eé]|herberg|estaminet|staminee|kroeg|taverne?|tavern|inn|arms|head|tap|tapperij|brasserie|bierhuis|biercaf[eé]|volkshuis|hof|gasthof|gasthaus|wirtshaus|kneipe|alehouse|ale house|in de|in den|in 't|bij|'t)(?![\p{L}\p{N}])/iu;
  const TREND = /\b(cocktails?|lounge|rooftop|sky ?bar|club|speakeasy|gin|wine|wijn|vino|tapas|beach|disco|karaoke|shisha|hookah|sports? bar)\b/i;
  const score = t => {
    let v = 2.5; const why = [], neg = [];
    const n = t.name || "", a = t.amenity || "";
    if (a === "pub") { v += 1; why.push("gewone kroeg") } else if (a === "biergarten") { v += 0.5; why.push("biertuin") }
    if (OLD.test(n)) { v += 0.5; why.push("klassieke naam") }
    if (t.brand || t["brand:wikidata"]) { v -= 1.5; neg.push("keten") }
    if (TREND.test(n) || t.cocktails === "yes" || /cocktail|lounge|nightclub/.test(t.bar || "") || t.amenity === "nightclub") { v -= 1; neg.push("cocktail/lounge") }
    if (t.real_ale === "yes" || t.microbrewery === "yes" || split(t.brewery).length) { v += 0.5; why.push(t.real_ale === "yes" ? "real ale" : "bier aangegeven") }
    if (t.sport || t.darts === "yes" || t.billiards === "yes" || /darts|billiards|pool|biljart/.test(t["leisure:activities"] || "") || t.games) { v += 0.5; why.push("darts/biljart") }
    if (t.real_fire === "yes") { v += 0.25; why.push("open haard") }
    if (t.dog === "yes") { v += 0.25; why.push("honden welkom") }
    if (t.television === "yes" || /tv|sport/.test(t["sport:tv"] || "")) { v += 0.25; why.push("sport op tv") }
    const oh = t.opening_hours || ""; const m = oh.match(/\b(0\d|1[01]):\d\d\s*-/);
    if (m) { v += 0.25; why.push("open overdag") }
    if (t.historic || t.heritage || /^1[0-8]\d\d|^19[0-5]\d/.test(t.start_date || "")) { v += 0.25; why.push("historisch") }
    v = Math.min(5, Math.max(1, Math.round(v * 2) / 2));
    return {v, why: why.concat(neg.map(x => "− " + x))};
  };
  // Facebook/Instagram uit OpenStreetMap: volledige link of enkel de accountnaam; alleen echte facebook.com/instagram.com-adressen
  const social = (v, base, host) => {
    v = String(v || "").split(";")[0].trim(); if (!v) return "";
    if (/^https?:\/\//i.test(v) || /^(www\.)?(facebook|fb|instagram)\.com\//i.test(v)) { const u = safeUrl(v); try { return u && host.test(new URL(u).hostname) ? u : "" } catch (e) { return "" } }
    const h = v.replace(/^@/, ""); return /^[A-Za-z0-9._-]{2,80}$/.test(h) ? base + h : "";
  };
  const toPlace = e => {
    const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    const k = kindOf(t); if (!k || lat == null) return null;
    const brewpub = t.microbrewery === "yes" && k !== "brew";
    const type = t.amenity === "bar" ? "Bar" : t.amenity === "biergarten" ? "Biergarten" : t.amenity === "pub" ? "Pub / café" : KIND[k].one;
    return {
      id: e.type + e.id, k: brewpub ? "brew" : k, brewpub, lat, lon, type,
      named: !!(t.name || t["name:en"] || t.brand),
      n: t.name || t["name:en"] || t.brand || type + " zonder naam",
      street: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "),
      city: t["addr:city"] || t["addr:village"] || t["addr:town"] || "",
      taps: split(t.brewery),
      realAle: t.real_ale === "yes",
      food: t.food === "yes" || !!t.cuisine,
      web: safeUrl(t.website || t["contact:website"] || t.url),
      fb: social(t["contact:facebook"] || t.facebook, "https://www.facebook.com/", /(^|\.)facebook\.com$|(^|\.)fb\.com$/),
      ig: social(t["contact:instagram"] || t.instagram, "https://www.instagram.com/", /(^|\.)instagram\.com$/),
      sc: k === "pub" ? score(t) : null,
      ft: [t.amenity === "biergarten" || t.beer_garden === "yes" ? "biertuin" : t.outdoor_seating === "yes" ? "terras" : "", t.live_music === "yes" ? "livemuziek" : "", t.wheelchair === "yes" ? "rolstoeltoegankelijk" : "", t.food === "yes" || t.cuisine ? "eten" : ""].filter(Boolean),
      tel: String(t.phone || t["contact:phone"] || "").split(";")[0].replace(/[^+\d]/g, "").slice(0, 16),
      chk: (String(t["check_date:opening_hours"] || t["opening_hours:check_date"] || t.check_date || t["survey:date"] || "").match(/^(\d{4})/) || [])[1] || "",
      wd: /^Q\d+$/.test(t.wikidata || "") ? t.wikidata : "",
      oh: t.opening_hours || "",
      big: t.amenity === "biergarten" || t.outdoor_seating === "yes" || t.beer_garden === "yes" || +t.capacity >= 40,
      small: t.amenity === "bar" || (+t.capacity > 0 && +t.capacity < 25)
    };
  };

  // ---------- afstand en Google Maps ----------
  const dist = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };
  const km = d => d < 1 ? Math.max(10, Math.round(d * 100) * 10) + " m" : d.toFixed(d < 10 ? 1 : 0).replace(".", ",") + " km";
  // officiële Google Maps-links (geen sleutel nodig): https://developers.google.com/maps/documentation/urls/get-started
  const gmaps = p => {
    const q = p.named ? [p.n, p.street, p.city || (st.mine ? "" : st.name)].filter(Boolean).join(", ") : `${p.lat},${p.lon}`;
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  };
  const gmapsAll = k => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${KIND[k].g} near ${st.mine ? `${st.lat.toFixed(5)},${st.lon.toFixed(5)}` : st.name}`);

  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  try { localStorage.removeItem("rr-gkey"); localStorage.removeItem("rr-gcount") } catch (e) {} // vroegere Google-koppeling: sleutel wissen

  // ---------- tekenen ----------
  const known = () => new Set((window.RRK ? RRK.beers() : []).map(b => (b.b || "").toLowerCase()).filter(Boolean));
  const hours = p => window.RRH && p.oh ? RRH.label(p.oh) : null;
  const stars = v => `<span class="nb-st" style="--v:${v / 5 * 100}%" aria-hidden="true">★★★★★</span>`;
  const row = (p, kn) => {
    const d = dist(st, p);
    const bits = (p.sc ? [p.type === "Bar" ? "bar" : ""] : [p.brewpub ? "brouwcafé" : p.type, p.realAle ? "real ale" : ""]).filter(Boolean).concat(p.ft || []);
    const hit = p.taps.filter(x => kn.has(x.toLowerCase()));
    return `<li class="nb-it"><a class="nb-go" href="${esc(gmaps(p))}" target="_blank" rel="noopener">
${p.wimg ? `<span class="nb-ic ph"><img src="${esc(p.wimg)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('ph');this.remove()"></span>` : `<span class="nb-ic" style="--c:${KIND[p.k].col}"><svg viewBox="0 0 24 24" aria-hidden="true">${KIND[p.k].ico}</svg></span>`}
<span class="nb-tx"><b>${esc(p.n)}</b>${(o => o ? `<small class="nb-oh ${o.c}">${esc(o.t)}${p.chk ? `<span class="nb-old"> · ${+p.chk <= new Date().getFullYear() - 3 ? `uren uit ${p.chk} (oud)` : `nagekeken ${p.chk}`}</span>` : ""}</small>` : p.k === "pub" ? `<small class="nb-oh unk">Uren onbekend</small>` : "")(hours(p))}${bits.length || p.street ? `<small>${esc(bits.concat(p.street ? [p.street] : []).join(" · "))}</small>` : ""}${p.sc && p.sc.why.length ? `<small class="nb-why">${p.sc.why.map(w => `<span${w[0] === "−" ? ' class="neg"' : ""}>${esc(w.replace("− ", ""))}</span>`).join("")}</small>` : ""}${p.taps.length ? `<small class="nb-tap">Schenkt ${p.taps.map(esc).join(", ")}${hit.length ? ` <em>· ken je al</em>` : ""}</small>` : ""}</span>
<span class="nb-rt">${p.sc ? `<span class="nb-sc" title="Lokaal-score (schatting)"><i>${p.sc.v.toFixed(1).replace(".", ",")}</i>${stars(p.sc.v)}</span>` : ""}<span class="nb-d">${km(d)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></span></a>
${p.k !== "shop" ? `<button type="button" class="nb-add" data-nt="${esc(p.id)}" aria-pressed="${tour.includes(p.id)}">${tour.includes(p.id) ? `✓ In je tocht (${tour.indexOf(p.id) + 1})` : "+ Kroegentocht"}</button>` : ""}${(ex => ex.length ? `<div class="nb-ex">${ex.join("")}</div>` : "")([(p.tel || "").length >= 6 ? `<a href="tel:${esc(p.tel)}">Bellen</a>` : "", p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : "", p.wiki ? `<a href="${esc(p.wiki)}" target="_blank" rel="noopener">Wikipedia</a>` : "", p.fb ? `<a href="${esc(p.fb)}" target="_blank" rel="noopener">Facebook</a>` : "", p.ig ? `<a href="${esc(p.ig)}" target="_blank" rel="noopener">Instagram</a>` : "", p.k === "pub" ? `<a href="https://untappd.com/search?q=${encodeURIComponent(p.n)}&type=venue" target="_blank" rel="noopener">Op tap (Untappd)</a>` : "", p.k === "brew" ? `<a href="https://untappd.com/search?q=${encodeURIComponent(p.n)}&type=brewery" target="_blank" rel="noopener">Bieren op Untappd</a>` : ""].filter(Boolean))}</li>`;
  };
  const localBeer = list => {
    const brews = list.filter(p => p.k === "brew" && p.named);
    const tap = new Map();
    list.forEach(p => p.taps.forEach(t => { const k = t.toLowerCase(); const v = tap.get(k) || {n: t, c: 0}; v.c++; tap.set(k, v) }));
    const taps = [...tap.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n)).slice(0, 10);
    if (!brews.length && !taps.length) return "";
    return `<section class="nb-local"><h3>Lokaal bier</h3>
${brews.length ? `<p><b>Brouwerijen:</b> ${brews.slice(0, 8).map(b => `<a href="${esc(gmaps(b))}" target="_blank" rel="noopener">${esc(b.n)}</a>`).join(", ")}</p>` : ""}
${taps.length ? `<p><b>Veel geschonken:</b> ${taps.map(t => esc(t.n) + (t.c > 1 ? ` <span>(${t.c} cafés)</span>` : "")).join(", ")}</p>` : ""}</section>`;
  };
  const head = () => `<div class="nb-where"><div><small>${st.mine ? "Rond je locatie" : "Rond"}</small><b>${esc(st.name || "je locatie")}</b></div>
<div class="nb-r" role="group" aria-label="Straal">${RADII.map(r => `<button type="button" data-nr="${r}" aria-pressed="${st.r === r}">${r} km</button>`).join("")}</div></div>
<div class="nb-f">${Object.entries(KIND).map(([k, v]) => `<button type="button" data-nf="${k}" aria-pressed="${st.on[k]}" style="--c:${v.col}">${v.chip}</button>`).join("")}</div>`;
  // ---------- kroegentocht ----------
  const MAXT = 9; // Google Maps aanvaardt een vertrekpunt, tot 8 tussenstops en een eindpunt
  const byId = id => places.find(p => p.id === id);
  const order = ids => { // dichtstbijzijnde eerst, telkens naar de volgende dichtstbijzijnde
    let cur = st, left = ids.map(byId).filter(Boolean), out = [];
    while (left.length) { left.sort((a, b) => dist(cur, a) - dist(cur, b)); cur = left.shift(); out.push(cur) }
    return out;
  };
  const walkKm = l => { let t = 0, c = st; l.forEach(p => { t += dist(c, p); c = p }); return t * 1.3 };
  const place = p => p.named ? [p.n, p.street, p.city || (st.mine ? "" : st.name)].filter(Boolean).join(", ") : `${p.lat},${p.lon}`;
  const tourUrl = l => {
    const u = new URL("https://www.google.com/maps/dir/");
    u.searchParams.set("api", "1");
    if (st.mine) u.searchParams.set("origin", `${st.lat.toFixed(6)},${st.lon.toFixed(6)}`);
    u.searchParams.set("destination", place(l[l.length - 1]));
    if (l.length > 1) u.searchParams.set("waypoints", l.slice(0, -1).map(place).join("|"));
    u.searchParams.set("travelmode", "walking");
    return u.toString();
  };
  // planner: kiest cafés die bij aankomst open zijn, binnen de wandelafstand, de meest lokale eerst
  const WALK = 4.5; // km per uur
  const startDate = () => {
    const now = new Date(); if (!st.tp.start) return now;
    const [h, m] = st.tp.start.split(":").map(Number), d = new Date(now); d.setHours(h, m, 0, 0);
    if (d < now - 3600000) d.setDate(d.getDate() + 1);
    return d;
  };
  const isTomorrow = d => d.toDateString() !== new Date().toDateString();
  // uiterlijk einduur: het eerstvolgende HH:MM na het vertrek (vertrek 20:00, einde 02:00 = de nacht erna)
  const endDate = () => { const e = st.tp.end; if (!e) return null; const s0 = startDate(), [h, m] = e.split(":").map(Number), d = new Date(s0); d.setHours(h, m, 0, 0); if (d <= s0) d.setDate(d.getDate() + 1); return d };
  const lateNight = d => d.getHours() < 6;
  const hm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const jit = (id, k) => { let h = k * 7919; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000 };
  let alt = 0, firsts = [], planMsg = "";
  const plan = () => {
    const tp = st.tp, groot = tp.p >= 6;
    const cands = places.filter(p => p.k === "pub" && p.named && p.sc && p.sc.v >= 2.5 && dist(st, p) <= st.r + 0.05);
    let cur = st, t = startDate(), walked = 0; const out = [], end = endDate();
    for (let i = 0; i < tp.n; i++) {
      let best = null, bv = -1e9;
      for (const c of cands) {
        if (out.includes(c) || (i === 0 && firsts.includes(c.id))) continue;
        const d = dist(cur, c) * 1.3; if (walked + d > tp.km + 0.05) continue;
        const arrive = new Date(+t + d / WALK * 3600000);
        const o = window.RRH ? RRH.openFor(c.oh, arrive, tp.stay) : null; if (o === false) continue;
        if (o === null && lateNight(arrive)) continue; // 's nachts geen cafés met onbekende uren
        if (end && +arrive + tp.stay * 60000 > +end) continue;
        const lf = window.RRH ? RRH.left(c.oh, arrive) : null;
        const v = c.sc.v + (o === null ? -0.4 : 0) + (lf != null && lf < 150 ? 0.6 : 0) + (groot ? (c.big ? .6 : 0) + (c.small ? -.6 : 0) : 0) - 0.9 * d + (alt ? jit(c.id, alt) * 0.9 : 0);
        if (v > bv) { bv = v; best = c }
      }
      if (!best) break;
      const d = dist(cur, best) * 1.3; walked += d; t = new Date(+t + d / WALK * 3600000 + tp.stay * 60000); out.push(best); cur = best;
    }
    if (out.length) firsts.push(out[0].id);
    tour = out.map(p => p.id);
    planMsg = !out.length ? `Geen cafés gevonden die open zijn en binnen ${tp.km} km wandelen liggen. Kies een grotere afstand of een later vertrekuur.` : out.length < tp.n ? `Maar ${out.length} van de ${tp.n} cafés passen: de rest is dicht (of sluit voor je weg moet), ligt te ver${end ? `, of valt na ${tp.end}` : ""}. Kies een grotere afstand, een later einduur of korter per café.` : "";
  };
  // tijdschema voor de tocht zoals hij nu is (ook als je zelf cafés koos)
  const schedule = l => {
    let cur = st, t = startDate(), walked = 0;
    return {stops: l.map(p => { const d = dist(cur, p) * 1.3; walked += d; const arrive = new Date(+t + d / WALK * 3600000); t = new Date(+arrive + st.tp.stay * 60000); cur = p; return {p, arrive, open: window.RRH ? RRH.openFor(p.oh, arrive, st.tp.stay) : null, close: window.RRH ? RRH.closesAt(p.oh, arrive) : null} }), walked, end: t};
  };
  const step = (k, v, min, max) => `<span class="tp-step"><button type="button" data-tp="${k}" data-d="-1" aria-label="Minder" ${v <= min ? "disabled" : ""}>−</button><b>${v}</b><button type="button" data-tp="${k}" data-d="1" aria-label="Meer" ${v >= max ? "disabled" : ""}>+</button></span>`;
  const seg = (k, vals, cur, fmt) => `<span class="tp-seg">${vals.map(v => `<button type="button" data-tps="${k}" data-val="${v}" aria-pressed="${cur === v}">${fmt(v)}</button>`).join("")}</span>`;
  const tourText = () => {
    const l = tour.map(byId).filter(Boolean), sc = schedule(l);
    return `Kroegentocht · ${l.length} ${l.length === 1 ? "café" : "cafés"} · ${km(sc.walked)} wandelen\n` +
      sc.stops.map(x => `${hm(x.arrive)} ${x.p.n}${x.p.street ? ` (${x.p.street})` : ""}${x.close ? ` · open tot ${x.close}` : ""}`).join("\n") +
      `\nKlaar rond ${hm(sc.end)}\nRoute: ${tourUrl(l)}`;
  };
  const shareTour = async () => {
    const txt = tourText(), msg = $("#tpshared"), say = t => { if (msg) { msg.textContent = t; msg.hidden = false } };
    if (navigator.share) { try { await navigator.share({title: "Kroegentocht", text: txt}); return } catch (e) { if (e && e.name === "AbortError") return } }
    try { await navigator.clipboard.writeText(txt); say("Gekopieerd: plak de tocht in WhatsApp of een bericht.") } catch (e) { say("Delen lukt hier niet. Kopieer de tocht hieronder.") ; if (msg) { const ta = document.createElement("textarea"); ta.value = txt; ta.rows = 6; ta.style.width = "100%"; msg.appendChild(ta) } }
  };
  const tourBar = () => {
    const tp = st.tp, l = tour.map(byId).filter(Boolean);
    const rondje = tp.p > 1 ? (tp.p === tp.n ? `Met ${tp.p} personen en ${tp.n} cafés trakteert iedereen één rondje.` : tp.p <= 8 ? `<button type="button" class="tp-pp" data-ntour="pp">Eén café per persoon (${tp.p})</button>` : "") : "";
    const opts = `<div class="tp">
<div class="tp-r"><span>Cafés</span>${step("n", tp.n, 1, 8)}</div>
<div class="tp-r"><span>Personen</span>${step("p", tp.p, 1, 20)}</div>
<div class="tp-r"><span>Max. wandelen</span>${seg("km", [1, 2, 3, 5], tp.km, v => v + " km")}</div>
<div class="tp-r"><span>Per café</span>${seg("stay", [30, 45, 60, 90], tp.stay, v => v === 90 ? "1u30" : v === 60 ? "1 uur" : v + " min")}</div>
<div class="tp-r"><span>Vertrek</span><span class="tp-seg"><button type="button" data-tpnow aria-pressed="${!tp.start}">Nu</button><input type="time" id="tpstart" value="${esc(tp.start)}" aria-label="Vertrekuur"></span></div>
${tp.start && isTomorrow(startDate()) ? `<p class="tp-note">${esc(tp.start)} is vandaag al voorbij: de tocht is voor morgen.</p>` : ""}
<div class="tp-r"><span>Uiterlijk tot</span><span class="tp-seg">${["00:00", "01:00", "02:00", "03:00", ""].map(v => `<button type="button" data-tpend="${v}" aria-pressed="${tp.end === v}">${v || "Geen"}</button>`).join("")}</span></div>
${rondje ? `<p class="tp-note">${rondje}</p>` : ""}${tp.p >= 6 ? `<p class="tp-note">Grote groep: cafés met een biertuin of terras krijgen voorrang, kleine bars minder. Bel vooraf om zeker te zijn van plaats.</p>` : ""}</div>`;
    if (!l.length) return `<div class="nb-tour"><b>Kroegentocht plannen</b><small>De app kiest de meest lokale cafés die open zijn als je aankomt. Je kunt ook zelf cafés toevoegen met <b>+ Kroegentocht</b>.</small>${opts}<button type="button" class="nb-tgo" data-ntour="plan">Plan mijn tocht</button>${planMsg ? `<p class="tp-warn">${esc(planMsg)}</p>` : ""}</div>`;
    const sc = schedule(l), mins = Math.round(sc.walked / WALK * 60);
    return `<div class="nb-tour"><b>Kroegentocht · ${l.length} ${l.length === 1 ? "café" : "cafés"}</b><small>${km(sc.walked)} wandelen (ca. ${mins} min)${st.mine ? " vanaf je locatie" : ""} · vertrek ${isTomorrow(startDate()) ? "morgen " : ""}${hm(startDate())} · klaar rond ${hm(sc.end)}</small>
<ol class="tp-list">${sc.stops.map(x => `<li><span class="tp-t">${hm(x.arrive)}</span><span><b>${esc(x.p.n)}</b><small>${x.p.sc ? `★ ${x.p.sc.v.toFixed(1).replace(".", ",")} · ` : ""}${x.open === false ? `<em class="tp-x">dicht bij aankomst</em>` : x.close ? `open tot ${x.close}` : x.open ? "open" : "uren onbekend"}</small></span></li>`).join("")}</ol>
${planMsg ? `<p class="tp-warn">${esc(planMsg)}</p>` : ""}
<div class="nb-tb"><a class="nb-tgo" href="${esc(tourUrl(l))}" target="_blank" rel="noopener">Start route in Google Maps</a><button type="button" class="nb-tshare" data-ntour="share">Deel tocht</button></div><p class="tp-shared" id="tpshared" role="status" hidden></p>
<div class="nb-tb"><button type="button" data-ntour="alt">Andere route</button><button type="button" data-ntour="opts" aria-expanded="${!!st.tpOpen}">Instellingen</button><button type="button" data-ntour="clear">Wissen</button></div>${st.tpOpen ? opts + `<button type="button" class="nb-tgo" data-ntour="plan">Opnieuw plannen</button>` : ""}</div>`;
  };
  const draw = msg => {
    const body = $("#nbbody"); if (!body) return;
    const intro = $("#nbintro"); if (intro) intro.hidden = st.lat != null;
    drawSaved();
    if (st.lat == null) { body.innerHTML = ""; return }
    if (msg) { body.innerHTML = head() + `<p class="nb-msg">${msg}</p>`; return }
    const old = offAt ? `<p class="nb-off">Geen verbinding: je ziet de lijst die bewaard werd op ${new Date(offAt).toLocaleDateString("nl-BE", {day: "numeric", month: "long"})}.</p>` : pending ? `<p class="nb-off nb-busy">${esc(pending)}</p>` : "";
    const kn = known();
    const list = places.filter(p => p.named && dist(st, p) <= st.r + 0.05 && !(st.hideClosed && (hours(p) || {}).c === "closed")).sort((a, b) => dist(st, a) - dist(st, b));
    let h = head() + old + (st.on.pub ? tourBar() : "") + localBeer(list.filter(p => st.on[p.k]));
    let any = false;
    for (const k of Object.keys(KIND)) {
      if (!st.on[k]) continue;
      const l = list.filter(p => p.k === k);
      if (k === "pub" && st.sort === "best") l.sort((a, b) => b.sc.v - a.sc.v || dist(st, a) - dist(st, b));
      h += `<section class="nb-g"><div class="nb-gh"><h3>${KIND[k].lbl} <span>${l.length}</span></h3><a href="${esc(gmapsAll(k))}" target="_blank" rel="noopener">Alles in Google Maps</a></div>`;
      if (k === "pub" && l.length) h += `<div class="nb-sort" role="group" aria-label="Sorteren"><button type="button" data-ns="best" aria-pressed="${st.sort === "best"}">Meest lokaal</button><button type="button" data-ns="near" aria-pressed="${st.sort === "near"}">Dichtstbij</button><button type="button" data-nhide aria-pressed="${st.hideClosed}">Verberg gesloten</button></div>${st.mine ? "" : `<p class="nb-legend">Openingsuren volgens OpenStreetMap, berekend met de klok van je toestel.</p>`}<p class="nb-legend">★ Lokaal-score: een schatting op 5 uit de kenmerken in OpenStreetMap (gewone kroeg of bar, keten, cocktails, darts, real ale, open haard, honden welkom, sport op tv, open overdag). Het zijn geen reviews: tik op een café voor de echte Google-reviews.</p>`;
      h += l.length ? `<ul>${l.slice(0, 40).map(p => row(p, kn)).join("")}</ul>${l.length > 40 ? `<p class="small">En nog ${l.length - 40}: kies een kleinere straal of open ze in Google Maps.</p>` : ""}` : `<p class="nb-none">Geen ${KIND[k].lbl.toLowerCase()} gevonden binnen ${st.r} km.</p>`;
      h += `</section>`;
      any = true;
    }
    if (!any) h += `<p class="nb-msg">Zet minstens één soort aan.</p>`;
    body.innerHTML = h;
  };

  // ---------- ophalen ----------
  // Wikidata: foto (Wikimedia Commons) en Wikipedia-artikel voor cafés en brouwerijen met een wikidata-koppeling
  const WD = {};
  const wikidata = async key => {
    const want = [...new Set(places.filter(p => p.wd && p.k !== "shop" && !(p.wd in WD)).map(p => p.wd))].slice(0, 50);
    if (want.length) {
      try {
        const r = await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${want.join("|")}&props=claims|sitelinks&sitefilter=nlwiki|enwiki|frwiki|dewiki&format=json&origin=*`);
        const j = await r.json();
        for (const id of want) {
          const e = (j.entities || {})[id] || {}, img = (((e.claims || {}).P18 || [])[0] || {}).mainsnak, sl = e.sitelinks || {};
          const f = img && img.datavalue && img.datavalue.value, w = sl.nlwiki || sl.enwiki || sl.frwiki || sl.dewiki;
          WD[id] = {img: f ? "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(String(f).replace(/ /g, "_")) + "?width=120" : "", wiki: w ? `https://${w.site.replace("wiki", "")}.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g, "_"))}` : ""};
        }
      } catch (e) { return }
    }
    let hit = false;
    places.forEach(p => { const x = p.wd && WD[p.wd]; if (x && (x.img || x.wiki)) { p.wimg = x.img; p.wiki = x.wiki; hit = true } });
    if (hit && lastKey === key && !busy) { remember(key); draw() }
  };
  const toPlaces = j => { const seen = new Set(); return (j.elements || []).map(toPlace).filter(p => p && !seen.has(p.id) && seen.add(p.id)) };
  const remember = key => {
    SAVED = [{key, name: st.name || "je locatie", mine: st.mine, lat: st.lat, lon: st.lon, r: st.r, at: Date.now(), places: places.filter(p => p.named)}].concat(SAVED.filter(x => x.key !== key && !(x.name === st.name && !x.mine && !st.mine))).slice(0, 6);
    keepSaved();
  };
  let pending = ""; // tekst onder de lijst zolang er nog bijgeladen wordt
  const load = async quiet => {
    if (st.lat == null) return;
    if (busy) { again = true; return }
    const key = `${st.lat.toFixed(4)},${st.lon.toFixed(4)},${st.r}`;
    if (key === lastKey) { draw(); return }
    busy = true;
    // meteen iets tonen: de bewaarde lijst van (bijna) dezelfde plek, terwijl de verse lijst laadt
    const near = SAVED.find(x => x.r === st.r && dist(x, st) < 0.3);
    if (near && !quiet) { places = near.places; lastKey = key; pending = "Lijst bijwerken…"; draw(); quiet = true }
    else if (!quiet) draw("Plekken zoeken…");
    const stop = {on: false};
    const apply = (j, more) => { if (stop.done) return; places = toPlaces(j); lastKey = key; pending = more || ""; draw() };
    try {
      if (navigator.onLine === false) throw new Error("offline");
      const q = query(st.lat, st.lon, st.r * 1000);
      const ov = overpass(q); let ovDone = false; ov.then(() => { ovDone = true }, () => {});
      // reserve start na 2,5 s, of meteen als Overpass al faalt; toont de cafés al zodra die binnen zijn
      const nm = (async () => {
        await Promise.race([ov.catch(() => {}), wait(2500)]);
        if (ovDone) throw new Error("niet nodig");
        return nominatim(st.lat, st.lon, st.r, null, j => { if (!ovDone && j.elements.length) apply(j, "Nog meer plekken laden…") }, stop);
      })();
      const j = await Promise.any([ov, nm]);
      stop.on = true; apply(j); stop.done = true;
      busy = false; remember(key); drawSaved(); wikidata(key);
      // won de reserve, dan alsnog de vollere Overpass-lijst tonen als die nog komt
      if (!ovDone) ov.then(j2 => { if (lastKey === key && !busy) { places = toPlaces(j2); remember(key); draw(); wikidata(key) } }, () => {});
      if (again) { again = false; load(true) }
    } catch (e) {
      busy = false; stop.on = true; pending = "";
      const sv = savedFor(key) || (near && {places: near.places, at: near.at});
      if (again) { again = false; load(true); return }
      if (sv) { places = sv.places; lastKey = key; sv.off = true; offAt = sv.at; draw(); sv.off = false; offAt = 0; return }
      draw(navigator.onLine === false ? "Geen internet: dit heeft een verbinding nodig." : `De gegevens zijn even niet bereikbaar. <button type="button" class="nb-retry" data-nretry>Opnieuw proberen</button>`);
    }
  };
  const drawSaved = () => {
    const box = $("#nbsaved"); if (!box) return;
    const l = SAVED.filter(x => !x.mine);
    box.innerHTML = l.length ? `<small>Bewaard, werkt ook zonder bereik:</small>${l.map(x => `<button type="button" data-nsv="${esc(x.key)}" aria-pressed="${x.key === lastKey}">${esc(x.name)} <span>${x.r} km</span></button>`).join("")}` : "";
  };
  const openSaved = key => { const x = savedFor(key); if (!x) return; Object.assign(st, {lat: x.lat, lon: x.lon, name: x.name, mine: x.mine, r: x.r, at: Date.now()}); keep(); places = x.places; tour = []; keep(); lastKey = key; draw(); lastKey = ""; load(true) };
  const set = (lat, lon, name, mine) => { if (st.lat == null || dist(st, {lat: +lat, lon: +lon}) > 0.3) tour = []; st.lat = +lat; st.lon = +lon; st.name = name; st.mine = mine; st.at = Date.now(); keep(); lastKey = ""; load() };

  const search = async q => {
    const box = $("#nbres"); q = q.trim(); if (!q) return;
    box.hidden = false; box.innerHTML = `<p class="small">Zoeken…</p>`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=nl&q=${encodeURIComponent(q)}`);
      const j = r.ok ? await r.json() : [];
      if (!j.length) { box.innerHTML = `<p class="small">Geen plaats gevonden voor “${esc(q)}”.</p>`; return }
      if (j.length === 1) { pickHit(j[0]); return }
      box._hits = j;
      box.innerHTML = j.map((x, i) => `<button type="button" data-ni="${i}">${esc(x.display_name)}</button>`).join("");
    } catch (e) { box.innerHTML = `<p class="small">Zoeken lukt nu niet. Controleer je verbinding.</p>` }
  };
  const pickHit = x => { const box = $("#nbres"); box.hidden = true; box.innerHTML = ""; set(x.lat, x.lon, x.name || String(x.display_name).split(",")[0], false) };
  const locate = () => {
    if (!navigator.geolocation) { $("#nbbody").innerHTML = `<p class="nb-msg">Je toestel geeft geen locatie door. Zoek een plaats.</p>`; return }
    if (document.querySelector("#nbbody .nb-it")) { pending = "Je locatie bijwerken…"; draw() } else $("#nbbody").innerHTML = `<p class="nb-msg">Je locatie bepalen…</p>`;
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      // lijst meteen laden; de plaatsnaam komt er los van bij
      const was = st.mine && st.lat != null && dist(st, {lat, lon}) < 2 ? st.name : "";
      set(lat, lon, was || "je locatie", true);
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 5000);
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=nl&lat=${lat}&lon=${lon}`, {signal: ctl.signal}).then(r => r.json()).then(j => { const a = j.address || {}, n = a.village || a.town || a.city || a.suburb || a.municipality || ""; if (n && st.lat === lat) { st.name = n; keep(); const w = $(".nb-where b"); if (w) w.textContent = n } }).catch(() => {});
    }, e => { $("#nbbody").innerHTML = `<p class="nb-msg">${e.code === 1 ? "Geen toestemming voor je locatie. Zet ze aan via Instellingen → Privacy → Locatievoorzieningen → Safari-websites, of zoek een plaats." : "Je locatie kon niet bepaald worden. Zoek een plaats."}</p>` }, {enableHighAccuracy: false, timeout: 10000, maximumAge: 300000});
  };

  const build = () => {
    const host = $("#kaartapp"); if (!host) return;
    const first = !built;
    if (!built) { host.innerHTML = ui(); built = true }
    // waar je nu bent: is locatie al toegestaan en zocht je de vorige keer rond jezelf (of nog nergens), ververs dan meteen je positie
    const auto = () => st.lat == null || st.mine;
    if (first && auto() && navigator.permissions) navigator.permissions.query({name: "geolocation"}).then(p => { if (p.state === "granted") locate(); else if (st.lat != null) load() }).catch(() => { if (st.lat != null) load() });
    else if (first && st.lat != null) load();
    else if (!first && st.mine && Date.now() - (st.at || 0) > 10 * 60 * 1000) locate();
    else draw();
  };

  const keepScroll = (el, fn) => { const sel = el.dataset.tp ? `[data-tp="${el.dataset.tp}"][data-d="${el.dataset.d}"]` : el.dataset.tps ? `[data-tps="${el.dataset.tps}"][data-val="${el.dataset.val}"]` : "tpnow" in el.dataset ? "[data-tpnow]" : "tpend" in el.dataset ? `[data-tpend="${el.dataset.tpend}"]` : "[data-nhide]", y = el.getBoundingClientRect().top; fn(); const n = document.querySelector(sel); if (n) scrollBy(0, n.getBoundingClientRect().top - y) };
  document.addEventListener("change", e => { if (e.target.id === "tpstart") { st.tp.start = e.target.value || ""; keep(); keepScroll(e.target.closest(".tp").querySelector("[data-tpnow]"), () => draw()) } });
  document.addEventListener("submit", e => { if (e.target.id === "nbq") { e.preventDefault(); $("#nbqi").blur(); search($("#nbqi").value) } });
  document.addEventListener("click", e => {
    const host = $("#kaartapp"); const t = e.target.closest("#nbme,[data-nr],[data-nf],[data-ni],[data-nretry],[data-ns],[data-nt],[data-ntour],[data-nsv],[data-nhide],[data-tp],[data-tps],[data-tpnow],[data-tpend]"); if (!t || !host || !host.contains(t)) return;
    if (t.id === "nbme") locate();
    else if (t.dataset.nr) { st.r = +t.dataset.nr; keep(); lastKey = ""; load() }
    else if (t.dataset.nt) { const id = t.dataset.nt, i = tour.indexOf(id); if (i >= 0) tour.splice(i, 1); else if (tour.length >= MAXT) { alert(`Een tocht kan maximaal ${MAXT} stops hebben.`); return } else tour.push(id); tour = order(tour).map(p => p.id); keep(); const y = t.getBoundingClientRect().top; draw(); const n = document.querySelector(`[data-nt="${CSS.escape(id)}"]`); if (n) scrollBy(0, n.getBoundingClientRect().top - y) }
    else if (t.dataset.ntour) {
      const k = t.dataset.ntour, y = t.getBoundingClientRect().top;
      if (k === "plan") { alt = 0; firsts = []; plan(); st.tpOpen = false }
      else if (k === "alt") { alt++; plan() }
      else if (k === "clear") { tour = []; planMsg = ""; firsts = []; alt = 0 }
      else if (k === "opts") st.tpOpen = !st.tpOpen;
      else if (k === "pp") st.tp.n = Math.min(8, st.tp.p);
      else if (k === "share") { shareTour(); return }
      keep(); draw(); const box = $(".nb-tour"); if (box && k !== "opts") scrollBy(0, box.getBoundingClientRect().top - Math.min(y, 120));
    }
    else if (t.dataset.tp) { const k = t.dataset.tp, lim = k === "n" ? [1, 8] : [1, 20]; st.tp[k] = Math.max(lim[0], Math.min(lim[1], st.tp[k] + +t.dataset.d)); keep(); keepScroll(t, () => draw()) }
    else if (t.dataset.tps) { st.tp[t.dataset.tps] = +t.dataset.val; keep(); keepScroll(t, () => draw()) }
    else if ("tpend" in t.dataset) { st.tp.end = t.dataset.tpend; keep(); keepScroll(t, () => draw()) }
    else if ("tpnow" in t.dataset) { st.tp.start = ""; keep(); keepScroll(t, () => draw()) }
    else if ("nhide" in t.dataset) { st.hideClosed = !st.hideClosed; keep(); keepScroll(t, () => draw()) }
    else if (t.dataset.nsv) openSaved(t.dataset.nsv);
    else if (t.dataset.ns) { st.sort = t.dataset.ns; keep(); draw() }
    else if (t.dataset.nf) { const k = t.dataset.nf; st.on[k] = !st.on[k]; keep(); draw() }
    else if (t.dataset.ni) pickHit($("#nbres")._hits[+t.dataset.ni]);
    else if ("nretry" in t.dataset) { lastKey = ""; load() }
  });

  window.RRM = {show: build};
  if (document.body.dataset.view === "kaart") build();
})();

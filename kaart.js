/* Release Radar - Bierkaart
   Pubs, cafés, brouwerijen en bierwinkels in de buurt, uit OpenStreetMap.
   - kaart: Leaflet (vendor/leaflet), tegels van tile.openstreetmap.org
   - plekken: Overpass API (OpenStreetMap-gegevens), alleen binnen het zichtbare gebied
   - plaats zoeken: Nominatim (OpenStreetMap)
   Je locatie gaat alleen naar die diensten om de kaart te tonen; de app bewaart enkel het laatste kaartbeeld op je toestel. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const safeUrl = u => { u = String(u || "").trim(); if (!u) return ""; if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, ""); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : "" };
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
  const MINZOOM = 12;
  const KIND = {
    pub: {lbl: "Pubs & cafés", one: "Pub / café", col: "#d98a1f"},
    brew: {lbl: "Brouwerijen", one: "Brouwerij", col: "#2f7d4a"},
    shop: {lbl: "Bierwinkels", one: "Drankwinkel", col: "#b5384f"}
  };
  let ON = {pub: true, brew: true, shop: true};
  try { const o = JSON.parse(localStorage.getItem("rr-mapf") || "null"); if (o) ON = Object.assign(ON, o) } catch (e) {}
  let map, layer, me, meAt = null, places = [], lastKey = "", lastB = null, busy = false, built = false, loading = null, sel = null;

  // ---------- Leaflet pas laden als je de kaart opent ----------
  const loadLeaflet = () => loading || (loading = new Promise((ok, no) => {
    if (window.L) return ok();
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "vendor/leaflet/leaflet.js"; s.onload = ok; s.onerror = () => { loading = null; no(new Error("leaflet")) }; document.head.appendChild(s);
  }));

  const ui = () => `<div class="wrap">
  <h2>Bierkaart</h2>
  <form class="mk-q" id="mkq" role="search"><input id="mkqi" type="search" placeholder="Plaats, bv. Hook Norton of Brugge" aria-label="Zoek een plaats" autocomplete="off" enterkeyhint="search"><button type="submit">Zoek</button></form>
  <div class="mk-res" id="mkres" hidden></div>
  <div class="mk-bar"><button type="button" class="mk-me" id="mkme"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/><circle cx="12" cy="12" r="7"/></svg>Mijn locatie</button>
  ${Object.entries(KIND).map(([k, v]) => `<button type="button" class="mk-f" data-mf="${k}" aria-pressed="${ON[k]}"><i style="background:${v.col}"></i>${v.lbl}</button>`).join("")}</div>
  <div class="mk-map"><div id="mkmap" aria-label="Kaart"></div><button type="button" class="mk-here" id="mkhere" hidden>Zoek in dit gebied</button></div>
  <p class="mk-st" id="mkst" aria-live="polite"></p>
  <div id="mklocal"></div>
  <div class="mk-list" id="mklist"></div>
  <p class="small">Gegevens: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-bijdragers. Wat er getoond wordt, hangt af van wat vrijwilligers invullen: openingsuren en bieren kunnen ontbreken of verouderd zijn.</p>
</div>`;

  const status = t => { const e = $("#mkst"); if (e) e.textContent = t };

  // ---------- OpenStreetMap-gegevens ----------
  const kindOf = t => {
    if (t.craft === "brewery" || t.industrial === "brewery" || t.man_made === "works" && /brew/i.test(t.product || "")) return "brew";
    if (/^(pub|bar|biergarten)$/.test(t.amenity || "")) return "pub";
    if (/^(alcohol|beverages)$/.test(t.shop || "")) return "shop";
    return "";
  };
  const query = b => {
    const bb = `(${b.getSouth().toFixed(5)},${b.getWest().toFixed(5)},${b.getNorth().toFixed(5)},${b.getEast().toFixed(5)})`;
    return `[out:json][timeout:25];(nwr["amenity"~"^(pub|bar|biergarten)$"]${bb};nwr["craft"="brewery"]${bb};nwr["industrial"="brewery"]${bb};nwr["microbrewery"="yes"]${bb};nwr["shop"~"^(alcohol|beverages)$"]${bb};);out center tags 400;`;
  };
  const overpass = async q => {
    let err;
    for (const u of OVERPASS) {
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
        const r = await fetch(u, {method: "POST", body: "data=" + encodeURIComponent(q), headers: {"Content-Type": "application/x-www-form-urlencoded"}, signal: ctl.signal});
        clearTimeout(to);
        if (r.ok) return await r.json();
        err = new Error("HTTP " + r.status);
      } catch (e) { err = e }
    }
    throw err;
  };
  // openingsuren uit OSM ("Mo-Fr 12:00-23:00; Su off") leesbaar in het Nederlands
  const DAYS = {Mo: "ma", Tu: "di", We: "wo", Th: "do", Fr: "vr", Sa: "za", Su: "zo", PH: "feestdagen"};
  const dutchHours = h => String(h).replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => DAYS[d]).replace(/\boff\b|\bclosed\b/g, "gesloten").replace(/24\/7/, "dag en nacht open").replace(/\s*;\s*/g, " · ");
  const split = v => String(v || "").split(/\s*;\s*/).map(s => s.trim()).filter(Boolean);
  const toPlace = e => {
    const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    const k = kindOf(t); if (!k || lat == null) return null;
    const brewpub = t.microbrewery === "yes" && k !== "brew";
    return {
      id: e.type + e.id, k, brewpub, lat, lon,
      n: t.name || t["name:en"] || t.brand || (k === "brew" ? "Brouwerij" : k === "shop" ? "Drankwinkel" : t.amenity === "bar" ? "Bar" : t.amenity === "biergarten" ? "Biergarten" : "Café") + " (naam onbekend)",
      type: t.amenity === "bar" ? "Bar" : t.amenity === "biergarten" ? "Biergarten" : t.amenity === "pub" ? "Pub / café" : KIND[k].one,
      addr: [[t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "), [t["addr:postcode"], t["addr:city"] || t["addr:village"] || t["addr:town"]].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      hours: dutchHours(t.opening_hours || ""),
      taps: split(t.brewery), // bieren/brouwerijen die er geschonken worden (OSM-tag "brewery")
      realAle: t.real_ale === "yes",
      food: t.food === "yes" || !!t.cuisine,
      out: t.outdoor_seating === "yes" || t.beer_garden === "yes",
      web: safeUrl(t.website || t["contact:website"] || t.url),
      tel: t.phone || t["contact:phone"] || "",
      fb: safeUrl(t["contact:facebook"]),
      ig: safeUrl(t["contact:instagram"] && !/^https?:/.test(t["contact:instagram"]) ? "https://www.instagram.com/" + t["contact:instagram"].replace(/^@/, "") : t["contact:instagram"])
    };
  };

  // ---------- afstand ----------
  const dist = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };
  const km = d => d < 1 ? Math.round(d * 1000 / 10) * 10 + " m" : d.toFixed(d < 10 ? 1 : 0).replace(".", ",") + " km";
  const origin = () => meAt || (map ? {lat: map.getCenter().lat, lon: map.getCenter().lng} : null);

  // ---------- tekenen ----------
  const visible = () => places.filter(p => ON[p.k] || (p.brewpub && ON.brew));
  const drink = p => {
    const knows = window.RRK ? RRK.beers() : [];
    const brews = new Set(knows.map(b => (b.b || "").toLowerCase()).filter(Boolean));
    return p.taps.filter(x => brews.has(x.toLowerCase()));
  };
  const card = p => {
    const o = origin(), d = o ? dist(o, p) : null;
    const tags = [p.type, p.brewpub ? "brouwt zelf" : "", p.realAle ? "real ale" : "", p.food ? "eten" : "", p.out ? "terras / tuin" : ""].filter(Boolean);
    const known = drink(p);
    return `<article class="mk-c${sel === p.id ? " on" : ""}" id="mk-${esc(p.id)}" data-mp="${esc(p.id)}">
<div class="mk-ch"><i style="background:${KIND[p.brewpub ? "brew" : p.k].col}"></i><h3>${esc(p.n)}</h3>${d != null ? `<span class="mk-d">${km(d)}</span>` : ""}</div>
<p class="mk-t">${tags.map(esc).join(" · ")}</p>
${p.addr ? `<p class="mk-a">${esc(p.addr)}</p>` : ""}
${p.taps.length ? `<p class="mk-tap"><b>Schenkt:</b> ${p.taps.map(esc).join(", ")}${known.length ? ` <span class="mk-kn">(ken je al: ${known.map(esc).join(", ")})</span>` : ""}</p>` : ""}
${p.hours ? `<p class="mk-h"><b>Open:</b> ${esc(p.hours)}</p>` : ""}
<p class="mk-ln"><a href="https://maps.apple.com/?daddr=${p.lat},${p.lon}&q=${encodeURIComponent(p.n)}" target="_blank" rel="noopener">Route</a>${p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : ""}${p.tel ? `<a href="tel:${esc(p.tel.replace(/[^\d+]/g, ""))}">Bellen</a>` : ""}${p.fb ? `<a href="${esc(p.fb)}" target="_blank" rel="noopener">Facebook</a>` : ""}${p.ig ? `<a href="${esc(p.ig)}" target="_blank" rel="noopener">Instagram</a>` : ""}${p.k === "brew" || p.brewpub ? `<a href="https://untappd.com/search?q=${encodeURIComponent(p.n)}&type=brewery" target="_blank" rel="noopener">Bieren op Untappd</a>` : ""}</p>
</article>`;
  };
  const local = list => {
    // lokale bieren: brouwerijen in beeld + wat de cafés in beeld schenken (volgens OpenStreetMap)
    const brews = list.filter(p => p.k === "brew" || p.brewpub);
    const tap = new Map();
    list.forEach(p => p.taps.forEach(t => { const k = t.toLowerCase(); const v = tap.get(k) || {n: t, c: 0}; v.c++; tap.set(k, v) }));
    const taps = [...tap.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n)).slice(0, 12);
    if (!brews.length && !taps.length) return "";
    return `<section class="mk-local"><h3>Lokaal bier in dit gebied</h3>
${brews.length ? `<p class="mk-sub">Brouwerijen</p><div class="mk-chips">${brews.map(b => `<button type="button" data-mp="${esc(b.id)}">${esc(b.n)}</button>`).join("")}</div>` : ""}
${taps.length ? `<p class="mk-sub">Op de tap in de buurt</p><div class="mk-chips">${taps.map(t => `<span>${esc(t.n)}${t.c > 1 ? ` <b>${t.c}×</b>` : ""}</span>`).join("")}</div>` : ""}
</section>`;
  };
  const draw = () => {
    if (!map) return;
    layer.clearLayers();
    const list = visible(), o = origin();
    list.forEach(p => {
      const m = L.circleMarker([p.lat, p.lon], {radius: sel === p.id ? 10 : 7, weight: 2, color: "#fff", fillColor: KIND[p.brewpub ? "brew" : p.k].col, fillOpacity: 1});
      m.bindTooltip(p.n, {direction: "top", offset: [0, -6]});
      m.on("click", () => pick(p.id, false));
      m.addTo(layer);
    });
    const sorted = o ? list.slice().sort((a, b) => dist(o, a) - dist(o, b)) : list;
    $("#mklocal").innerHTML = local(list);
    $("#mklist").innerHTML = sorted.slice(0, 80).map(card).join("") + (sorted.length > 80 ? `<p class="small">Nog ${sorted.length - 80} plekken: zoom in om ze te zien.</p>` : "");
  };
  const pick = (id, fly) => {
    const p = places.find(x => x.id === id); if (!p) return;
    sel = id; draw();
    if (fly) map.setView([p.lat, p.lon], Math.max(map.getZoom(), 16));
    const el = document.getElementById("mk-" + id);
    if (el && !fly) el.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest"});
  };

  // ---------- ophalen ----------
  const fetchArea = async () => {
    if (!map || busy) return;
    if (map.getZoom() < MINZOOM) { status("Zoom verder in (of zoek een plaats) om cafés en brouwerijen te zien."); $("#mkhere").hidden = true; return }
    const b = map.getBounds(), key = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(x => x.toFixed(3)).join(",");
    if (key === lastKey || (lastB && lastB.contains(b) && map.getZoom() >= MINZOOM && places.length < 400)) { $("#mkhere").hidden = true; draw(); return }
    busy = true; $("#mkhere").hidden = true; status("Plekken zoeken…");
    try {
      const j = await overpass(query(b));
      const seen = new Set();
      places = (j.elements || []).map(toPlace).filter(p => p && !seen.has(p.id) && seen.add(p.id));
      lastKey = key; lastB = b; if (!places.some(p => p.id === sel)) sel = null;
      const c = k => places.filter(p => p.k === k || (k === "brew" && p.brewpub)).length;
      const nn = (n, a, b) => `${n} ${n === 1 ? a : b}`;
      status(places.length ? `${nn(c("pub"), "pub of café", "pubs en cafés")}, ${nn(c("brew"), "brouwerij", "brouwerijen")}, ${nn(c("shop"), "drankwinkel", "drankwinkels")} in dit gebied.` : "Niets gevonden in dit gebied. Zoom uit of verschuif de kaart.");
      draw();
    } catch (e) {
      status(navigator.onLine === false ? "Geen internet: de kaart heeft een verbinding nodig." : "De kaartgegevens zijn even niet bereikbaar. Probeer het zo opnieuw.");
      $("#mkhere").hidden = false;
    } finally { busy = false }
  };
  let moveT;
  const moved = () => {
    try { const c = map.getCenter(); localStorage.setItem("rr-map", JSON.stringify({lat: +c.lat.toFixed(5), lon: +c.lng.toFixed(5), z: map.getZoom()})) } catch (e) {}
    clearTimeout(moveT);
    if (map.getZoom() < MINZOOM) { $("#mkhere").hidden = true; status(places.length ? "Zoom in om het gebied te vernieuwen." : "Zoom verder in (of zoek een plaats) om cafés en brouwerijen te zien."); return }
    // automatisch vernieuwen na even stilstaan; de knop blijft als vangnet
    $("#mkhere").hidden = false;
    moveT = setTimeout(fetchArea, 900);
  };

  // ---------- plaats zoeken ----------
  const search = async q => {
    const box = $("#mkres"); q = q.trim(); if (!q) return;
    box.hidden = false; box.innerHTML = `<p class="small">Zoeken…</p>`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=nl&q=${encodeURIComponent(q)}`);
      const j = r.ok ? await r.json() : [];
      if (!j.length) { box.innerHTML = `<p class="small">Geen plaats gevonden voor “${esc(q)}”.</p>`; return }
      if (j.length === 1) { go(j[0]); return }
      box.innerHTML = j.map((x, i) => `<button type="button" data-gi="${i}">${esc(x.display_name)}</button>`).join("");
      box._hits = j;
    } catch (e) { box.innerHTML = `<p class="small">Zoeken lukt nu niet. Controleer je verbinding.</p>` }
  };
  const go = x => {
    const box = $("#mkres"); box.hidden = true; box.innerHTML = "";
    meAt = null; if (me) { me.remove(); me = null }
    const bb = x.boundingbox && x.boundingbox.map(Number);
    if (bb && bb.length === 4) map.fitBounds([[bb[0], bb[2]], [bb[1], bb[3]]], {maxZoom: 15});
    else map.setView([+x.lat, +x.lon], 14);
    if (map.getZoom() < 13) map.setZoom(13);
    lastKey = ""; lastB = null; setTimeout(fetchArea, 350);
  };
  const locate = () => {
    if (!navigator.geolocation) { status("Je toestel geeft geen locatie door."); return }
    status("Je locatie bepalen…");
    navigator.geolocation.getCurrentPosition(pos => {
      meAt = {lat: pos.coords.latitude, lon: pos.coords.longitude};
      if (me) me.remove();
      me = L.circleMarker([meAt.lat, meAt.lon], {radius: 8, weight: 3, color: "#fff", fillColor: "#2b6fd6", fillOpacity: 1}).addTo(map).bindTooltip("Jij");
      map.setView([meAt.lat, meAt.lon], 15); lastKey = ""; lastB = null; setTimeout(fetchArea, 350);
    }, e => status(e.code === 1 ? "Geen toestemming voor je locatie. Zet ze aan via Instellingen → Privacy → Locatievoorzieningen, of zoek een plaats." : "Je locatie kon niet bepaald worden. Zoek een plaats."), {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
  };

  // ---------- opbouwen ----------
  const build = async () => {
    const host = $("#kaartapp"); if (!host) return;
    if (!built) { host.innerHTML = ui(); built = true }
    if (map) { setTimeout(() => map.invalidateSize(), 50); return }
    status("Kaart laden…");
    try { await loadLeaflet() } catch (e) { status("De kaart kon niet geladen worden. Controleer je verbinding."); built = false; return }
    let start = {lat: 50.9, lon: 4.3, z: 8};
    try { const s = JSON.parse(localStorage.getItem("rr-map") || "null"); if (s && isFinite(s.lat)) start = s } catch (e) {}
    map = L.map("mkmap", {zoomControl: true, attributionControl: true}).setView([start.lat, start.lon], start.z);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
    map.attributionControl.setPrefix(false);
    layer = L.layerGroup().addTo(map);
    map.on("moveend", moved);
    if (start.z >= MINZOOM) fetchArea(); else status("Zoek een plaats of tik op Mijn locatie.");
  };

  document.addEventListener("submit", e => { if (e.target.id === "mkq") { e.preventDefault(); $("#mkqi").blur(); search($("#mkqi").value) } });
  document.addEventListener("click", e => {
    const t = e.target.closest("#mkme,#mkhere,[data-mf],[data-gi],[data-mp]"); if (!t || !$("#kaartapp").contains(t)) return;
    if (t.id === "mkme") locate();
    else if (t.id === "mkhere") { lastKey = ""; lastB = null; fetchArea() }
    else if (t.dataset.mf) { const k = t.dataset.mf; ON[k] = !ON[k]; t.setAttribute("aria-pressed", ON[k]); try { localStorage.setItem("rr-mapf", JSON.stringify(ON)) } catch (x) {} draw() }
    else if (t.dataset.gi) go($("#mkres")._hits[+t.dataset.gi]);
    else if (t.dataset.mp && (t.tagName === "BUTTON" || !e.target.closest("a"))) { pick(t.dataset.mp, true); $("#mkmap").scrollIntoView({behavior: "smooth", block: "center"}) }
  });

  window.RRM = {show: build};
  if (document.body.dataset.view === "kaart") build();
})();

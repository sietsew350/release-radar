/* Mijn kelder: rekken met flessen (swipen), proefrek met alles wat je dronk,
   toevoegen via een foto van het etiket (tekstherkenning op het toestel), streepjescode (Open Food Facts) of zelf invullen, en import van Untappd-check-ins.
   Alles wordt lokaal op het toestel bewaard (localStorage). */
(() => {
  const RR = window.RR; if (!RR) return;
  const {esc, got, drunk, fav, save, num} = RR;
  const $ = s => document.querySelector(s);
  const app = $("#kelderapp");
  const today = () => new Date().toISOString().slice(0, 10);
  let beers = []; try { beers = JSON.parse(localStorage.getItem("rr-beers") || "[]") } catch (e) {}
  const saveBeers = () => { try { localStorage.setItem("rr-beers", JSON.stringify(beers)) } catch (e) { alert("Je toestel heeft geen plaats meer om dit te bewaren.") } };
  let TAB = "huis", CAPQ = "", CAPN = 120, CUR = 0;

  // ---------- gegevens ----------
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const fromRelease = r => ({id: r.id, n: r.n, b: r.b, abv: r.abv, vol: r.vol, style: "", price: r.price, keep: r.keep, date: r.date, t: r.t || [], s: r.s, rel: true});
  const all = () => { const D = RR.D; const m = new Map(); (D ? D.releases : []).forEach(r => m.set(r.id, fromRelease(r))); beers.forEach(b => { if (!m.has(b.id)) m.set(b.id, b) }); return m };
  const cnt = id => got[id] === true ? 1 : (+got[id] || 0);
  const short = b => (b.s || String(b.n).replace(/^(the|de|het|la|le)\s+/i, "").slice(0, 4)).trim();
  const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h };
  const GLASS = ["#4a2a12", "#5c3315", "#2c3a20", "#3d2110", "#7a4512", "#2f4a22", "#54401c", "#2e1a0c", "#1f3a34"];

  // ---------- flessen tekenen ----------
  const bottle = (b, key, cls) => {
    const v = String(b.vol || ""), kind = /75|150|magnum/i.test(v) ? 1 : /44|50|stubby/i.test(v) ? 2 : 0;
    const c = GLASS[hash(b.b || b.n) % GLASS.length], W = 120, H = 320, x = 60, bt = 316;
    const w = kind === 2 ? 70 : kind === 1 ? 62 : 56, tall = kind === 1 ? 312 : kind === 2 ? 210 : 262;
    const bh = tall * (kind === 2 ? .66 : .56), sh = tall * (kind === 2 ? .16 : .2), nw = w * (kind === 1 ? .3 : .34);
    const p = `M${x - w / 2} ${bt - 6} Q${x - w / 2} ${bt} ${x - w / 2 + 6} ${bt} L${x + w / 2 - 6} ${bt} Q${x + w / 2} ${bt} ${x + w / 2} ${bt - 6} L${x + w / 2} ${bt - bh} C${x + w / 2} ${bt - bh - sh * .7} ${x + nw / 2} ${bt - bh - sh * .5} ${x + nw / 2} ${bt - bh - sh} L${x + nw / 2} ${bt - tall + 8} L${x - nw / 2} ${bt - tall + 8} L${x - nw / 2} ${bt - bh - sh} C${x - nw / 2} ${bt - bh - sh * .5} ${x - w / 2} ${bt - bh - sh * .7} ${x - w / 2} ${bt - bh}Z`;
    const ty = bt - tall, ly = bt - bh * .84, lh = bh * .6, t = esc(short(b)), fs = Math.min(17, (w - 12) / (Math.max(2, t.length) * .7));
    const top = kind === 1
      ? `<rect x="${x - nw * .6}" y="${ty - 4}" width="${nw * 1.2}" height="16" rx="3" fill="#c9a46a"/><path d="M${x - nw * .6} ${ty + 6}L${x - nw * .55} ${ty + 24}M${x + nw * .6} ${ty + 6}L${x + nw * .55} ${ty + 24}" stroke="#e8c77a" stroke-width="2"/>`
      : `<rect x="${x - nw * .62}" y="${ty + 2}" width="${nw * 1.24}" height="10" rx="2" fill="#d9b25a"/>`;
    return `<svg class="${cls || ""}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="g${key}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".22" stop-color="#fff" stop-opacity=".25"/><stop offset=".34" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient></defs>
<path d="${p}" fill="${c}"/><path d="${p}" fill="url(#g${key})"/>${top}
<rect x="${x - nw / 2 - 1}" y="${bt - bh - sh * .55}" width="${nw + 2}" height="${sh * .3}" rx="2" fill="#f3e6cc"/>
<rect x="${x - w / 2 + 3}" y="${ly}" width="${w - 6}" height="${lh}" rx="4" fill="#fbf3e2"/><rect x="${x - w / 2 + 7}" y="${ly + 4}" width="${w - 14}" height="${lh - 8}" rx="3" fill="none" stroke="#c89b4a" stroke-width="1.4"/>
<text x="${x}" y="${ly + lh / 2 + fs * .36}" text-anchor="middle" font-family="Alfa Slab One,Georgia,serif" font-size="${fs}" fill="#2a1608">${t}</text>
<rect x="${x - w * .34}" y="${bt - bh + 8}" width="${w * .08}" height="${bh * .8}" rx="2" fill="#fff" opacity=".25"/></svg>`;
  };

  // ---------- echte flesfoto's (data/images.json: id -> foto-URL van de webshop) ----------
  let IMG = {};
  fetch("data/images.json", {cache: "no-cache"}).then(r => r.ok ? r.json() : {}).then(j => { IMG = j || {}; if (RR.D) render() }).catch(() => {});
  const picOf = b => IMG[b.id] || b.img || "";
  const picSrc = u => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u) ? u : RR.safeUrl(u);
  const photo = b => picOf(b) ? `<div class="photo"><img src="${esc(picSrc(picOf(b)))}" alt="Foto van ${esc(b.n)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>` : "";
  // foto laadt niet: weghalen, dan blijft de getekende fles zichtbaar
  document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest) { const w = t.closest(".photo,.dphoto"); if (w) w.remove() } }, true);

  // ---------- bewaaradvies ----------
  let KEEP = {}; try { KEEP = JSON.parse(localStorage.getItem("rr-keep") || "{}") } catch (e) {}
  const saveKeep = () => { try { localStorage.setItem("rr-keep", JSON.stringify(KEEP)) } catch (e) {} };
  const YEAR = new Date().getFullYear();
  const WORDS = {een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, vijftien: 15, twintig: 20};
  // voorstel uit de tekst van de brouwerij, bv. "tot 5 jaar" of "nog tien jaar"
  const suggest = b => { const m = String(b.keep || "").toLowerCase().match(/(\d+|een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|vijftien|twintig)\s*jaar/); if (!m) return null; const n = /\d/.test(m[1]) ? +m[1] : WORDS[m[1]]; const y = yearOf(b); return {z: y + n, sug: true} };
  // vuistregel per soort bier, als er niets ingevuld is en de brouwerij niets zegt
  const RULES = [
    [/\b(ipa|neipa|dipa|pale ale|hop|hoppy|pils|pilsner|lager|wit|witbier|session)\b/, y => ({z: y}), "Hoppige en lichte bieren drink je best vers: de hop vervaagt binnen enkele maanden."],
    [/\b(kriek|framboos|framboise|fruit|airelle|coing|pruim|druif|cassis|mango|abrikoos)\b/, y => ({z: y + 5}), "Bij fruitbier en fruitlambiek vervaagt het fruit na enkele jaren; de zuurte blijft."],
    [/\b(geuze|gueuze|lambi(c|ek)|oud bruin|oudbruin|flanders|vlaams rood|rodenbach|foeder|zuur)\b/, y => ({z: y + 20}), "Oude geuze en lambiek kunnen in een koele kelder tot 20 jaar mee."],
    [/\b(quadrupel|quad|barley ?wine|imperial|stout|abt|barrel|oak|vat|whisky|whiskey|bourbon|cognac|armagnac|amarone|grand cru|reserva|donker)\b/, y => ({a: y + 1, z: y + 8}), "Zware, donkere en vatgerijpte bieren worden vaak beter na een jaar en blijven zo'n 5 à 10 jaar goed."],
    [/\b(tripel|triple|dubbel|blond|blonde|saison|bruin|amber|kerst|noel)\b/, y => ({z: y + 3}), "Tripels, dubbels en blonde bieren drink je best binnen 2 à 3 jaar."]
  ];
  const TAGTXT = {zuur: "zuur", donker: "donker"};
  // jaar van de fles: zelf ingevuld (vintage/botteling), anders een jaartal in de naam, anders release- of toevoegdatum
  const yearIn = s => { const m = String(s || "").match(/(?<!\d)(19[5-9]\d|20[0-4]\d)(?!\d)/g); const y = m && m.map(Number).filter(y => y <= YEAR + 1); return y && y.length ? Math.min(...y) : 0 };
  const yearOf = b => +b.vin || yearIn(b.n) || +(String(b.date || b.added || "").slice(0, 4)) || YEAR;
  const SOURBREW = /\b(rodenbach|cantillon|3 fonteinen|drie fonteinen|boon|tilquin|oud beersel|girardin|de cam|hanssens|timmermans|boerenerf|verhaeghe|vandervelden|bokke)\b/;
  const rule = b => {
    const txt = norm([b.style, b.n, ...(b.t || []).map(t => TAGTXT[t] || "")].join(" ")), y = yearOf(b);
    let hit = RULES.find(r => r[0].test(txt));
    if (SOURBREW.test(norm(b.b)) && (!hit || hit === RULES[3] || hit === RULES[4])) hit = RULES[2];
    if (!hit && num(b.abv) >= 9.5) hit = RULES[3];
    return hit ? Object.assign(hit[1](y), {sug: true, why: hit[2], src: "vuistregel"}) : null;
  };
  const keepOf = b => { const k = KEEP[b.id]; if (k && (k.a || k.z)) return Object.assign({src: "jij", why: "Zelf ingevuld."}, k); const s = suggest(b); if (s) return Object.assign(s, {src: "brouwerij", why: `Volgens de brouwerij of shop: ${b.keep}`}); return rule(b) };
  const status = b => {
    const k = keepOf(b); if (!k) return null;
    const x = {src: k.src, why: k.why};
    if (k.z && k.z < YEAR) return Object.assign(x, {c: "over", t: `Over zijn best (${k.z})`});
    if (k.z && k.z === YEAR) return Object.assign(x, {c: "now", t: "Drink dit jaar"});
    if (k.a && k.a > YEAR) return Object.assign(x, {c: "wait", t: `Nog bewaren tot ${k.a}`});
    return Object.assign(x, {c: "ok", t: k.z ? `Op dronk · best tot ${k.z}` : "Op dronk"});
  };
  // kelderadvies: alle flessen in huis per groep, dringendste eerst
  const advice = huis => {
    const g = {now: [], ok: [], wait: [], none: []};
    huis.forEach((b, i) => { const st = status(b); if (!st) g.none.push([b, i, st]); else (st.c === "over" || st.c === "now" ? g.now : g[st.c]).push([b, i, st]) });
    const zz = ([b]) => (keepOf(b) || {}).z || 9999, aa = ([b]) => (keepOf(b) || {}).a || 0;
    g.now.sort((x, y) => zz(x) - zz(y)); g.ok.sort((x, y) => zz(x) - zz(y)); g.wait.sort((x, y) => aa(x) - aa(y));
    return g;
  };
  const adviceSheet = () => {
    const M = all(), huis = [...M.values()].filter(b => cnt(b.id) > 0), g = advice(huis);
    const SRC = {jij: "jouw jaartallen", brouwerij: "brouwerij of shop", vuistregel: "vuistregel"};
    const sec = (t, sub, l) => l.length ? `<section class="adv"><h4>${t} <small>${l.length}</small></h4>${sub ? `<p class="note">${sub}</p>` : ""}${l.map(([b, , st]) => `<button class="adv-it" data-a="det" data-id="${esc(b.id)}"><span><b>${esc(b.n)}</b><small>${esc(b.b || "")}${cnt(b.id) > 1 ? ` · ${cnt(b.id)} flessen` : ""}</small>${st ? `<small class="adv-why">${esc(SRC[st.src] || "")}: ${esc(st.why || "")}</small>` : ""}</span>${st ? `<span class="kp ${st.c}">${esc(st.t)}</span>` : ""}</button>`).join("")}</section>` : "";
    open(`<h3>Kelderadvies ${YEAR}</h3><p class="note">Wat je dit jaar best opdrinkt, wat op dronk is en wat nog mag liggen. Waar jij of de brouwerij niets invulde, geldt een vuistregel per soort bier: tik op een fles om zelf jaren in te vullen.</p>
${sec("Nu drinken", "Op zijn best dit jaar of al voorbij zijn best.", g.now)}${sec("Op dronk", "Lekker nu, en het mag nog even liggen.", g.ok)}${sec("Laten liggen", "Wordt nog beter.", g.wait)}${sec("Zonder advies", "Geen jaartallen en de soort bier is niet te herkennen. Tik om ze in te vullen.", g.none)}`);
  };
  const kbadge = b => { const st = status(b); return st ? `<span class="kp ${st.c}">${esc(st.t)}</span>` : "" };
  const keepEdit = b => { const k = KEEP[b.id] || {}, sg = suggest(b) || rule(b), st = status(b); return `<p class="note">Bewaren</p>${b.keep ? `<p class="kt">Volgens de brouwerij of shop: ${esc(b.keep)}</p>` : ""}${st && st.src === "vuistregel" ? `<p class="kt">${kbadge(b)} Vuistregel: ${esc(st.why)} Vul hieronder zelf jaren in als je het beter weet.</p>` : ""}<div class="two kin"><label>Op dronk vanaf<input type="number" inputmode="numeric" min="1990" max="2100" placeholder="${sg && sg.a ? sg.a : "jaar"}" data-keep="a" data-id="${esc(b.id)}" value="${k.a || ""}"></label><label>Op zijn best tot<input type="number" inputmode="numeric" min="1990" max="2100" placeholder="${sg ? sg.z : "jaar"}" data-keep="z" data-id="${esc(b.id)}" value="${k.z || ""}"></label></div>` };

  // ---------- cijfers ----------
  const TAGSTYLE = {zuur: "Zuur", donker: "Donker", smaak: "Speciale smaak"};
  const styleOf = b => RR.ok(b.style) ? String(b.style).split(/\s+-\s+/)[0].trim() : ((b.t || []).map(t => TAGSTYLE[t]).find(Boolean) || "Onbekend");
  const tally = (list, key, w) => { const m = new Map(); list.forEach(b => { const k = key(b); if (k) m.set(k, (m.get(k) || 0) + w(b)) }); return [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) };
  const bars = (title, rows, unit) => { if (!rows.length) return ""; const max = rows[0][1]; return `<div class="st-card"><h3>${title}</h3>${rows.map(([k, v]) => `<div class="st-row"><span class="st-k">${esc(k)}</span><span class="st-bar"><i style="width:${Math.max(4, Math.round(v / max * 100))}%"></i></span><b>${v}${unit || ""}</b></div>`).join("")}</div>` };
  const stats = dr => {
    if (!dr.length) return `<p class="cel-empty">Nog geen cijfers. Zodra je bieren als <b>gedronken</b> aanduidt of je <b>Untappd</b>-check-ins importeert, zie je hier je overzicht.</p>`;
    const c = b => drunk[b.id].c || 1, rated = dr.filter(b => drunk[b.id].s), avg = rated.length ? rated.reduce((t, b) => t + num(drunk[b.id].s), 0) / rated.length : null;
    const abvs = dr.map(b => num(b.abv)).filter(x => !isNaN(x) && x > 0), brw = new Set(dr.map(b => norm(b.b)).filter(Boolean));
    const fmt = x => x.toFixed(1).replace(".", ",");
    let h = `<div class="cel-stats st4"><div><b>${dr.length}</b>verschillende bieren</div><div><b>${dr.reduce((t, b) => t + c(b), 0)}</b>keer gedronken</div><div><b>${brw.size}</b>brouwerijen</div><div><b>${avg === null ? "–" : "★ " + fmt(avg)}</b>gemiddelde score</div></div>`;
    h += bars("Favoriete stijlen", tally(dr, styleOf, c).slice(0, 6));
    h += bars("Meest gedronken brouwerijen", tally(dr, b => b.b || "", c).slice(0, 6));
    const top = rated.slice().sort((a, b) => num(drunk[b.id].s) - num(drunk[a.id].s) || c(b) - c(a)).slice(0, 5);
    if (top.length) h += `<div class="st-card"><h3>Hoogst gescoord</h3>${top.map(b => `<button class="st-top" data-a="det" data-id="${esc(b.id)}"><span><b>${esc(b.n)}</b><small>${esc(b.b || "")}</small></span><em>★ ${fmt(num(drunk[b.id].s))}</em></button>`).join("")}</div>`;
    h += bars("Per jaar (laatst gedronken)", tally(dr, b => String(drunk[b.id].d || "").slice(0, 4), () => 1).filter(([k]) => /^\d{4}$/.test(k)).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 6));
    if (abvs.length) h += `<p class="st-note">Gemiddeld alcoholpercentage: <b>${fmt(abvs.reduce((t, x) => t + x, 0) / abvs.length)}%</b> · sterkste: <b>${fmt(Math.max(...abvs))}%</b></p>`;
    return h;
  };

  // ---------- weergave ----------
  const pills = b => { const o = []; if (RR.ok(b.style)) o.push(esc(b.style)); if (RR.ok(b.abv)) o.push(esc(b.abv)); if (RR.ok(b.vol)) o.push(esc(b.vol)); if (RR.ok(b.price)) o.push(esc(b.price)); const d = drunk[b.id]; if (d) o.push(`<span class="ok">Gedronken${d.s ? " · ★ " + esc(d.s) : ""}</span>`); return `<div class="pills">${o.map(x => x.startsWith("<span") ? x : `<span>${x}</span>`).join("")}</div>` };

  const render = () => {
    const M = all(), huis = [...M.values()].filter(b => cnt(b.id) > 0), dr = [...M.values()].filter(b => drunk[b.id]), wish = [...M.values()].filter(b => fav[b.id] && !cnt(b.id));
    const bottles = huis.reduce((t, b) => t + cnt(b.id), 0), val = huis.reduce((t, b) => t + (isNaN(num(b.price)) ? 0 : num(b.price) * cnt(b.id)), 0);
    let h = `<div class="cel-wrap"><div class="cel-h"><h2>Mijn kelder</h2><button class="cel-add" data-a="add">+ Bier toevoegen</button></div>
<div class="cel-stats"><div><b>${bottles}</b>${bottles === 1 ? "fles" : "flessen"} in huis</div><div><b>${dr.length}</b>ooit gedronken</div><div><b>€${Math.round(val)}</b>geschatte waarde</div></div>
<div class="seg" role="group" aria-label="Kelder">${[["huis", "In huis", huis.length], ["proef", "Proefrek", dr.length], ["wens", "Lijst", wish.length], ["cijfers", "Cijfers", null]].map(([k, l, n]) => `<button data-tab="${k}" aria-pressed="${TAB === k}">${l}${n === null ? "" : ` <small>${n}</small>`}</button>`).join("")}</div>`;
    if (TAB === "huis") {
      if (!huis.length) h += `<p class="cel-empty">Je rekken zijn nog leeg. Tik bij een bier op <b>Gekocht</b>, of voeg er een toe met <b>+ Bier toevoegen</b>.</p>`;
      else {
        if (CUR >= huis.length) CUR = huis.length - 1;
        const urgent = huis.map((b, i) => [b, i, status(b)]).filter(([, , st]) => st && (st.c === "now" || st.c === "over"));
        const grp = advice(huis);
        h += `<div class="kban"><div class="kban-h"><b>Kelderadvies</b><button class="kmore" data-a="advies">Bekijk alles</button></div><div class="kcount">${[["now", "nu drinken", grp.now.length], ["ok", "op dronk", grp.ok.length], ["wait", "laten liggen", grp.wait.length]].filter(x => x[2]).map(([c, l, n]) => `<span class="kp ${c}">${n} ${l}</span>`).join("")}${grp.none.length ? `<span class="kp none">${grp.none.length} zonder advies</span>` : ""}</div>${urgent.map(([b, i, st]) => `<button data-i="${i}" class="kgo">${esc(b.n)} <span class="kp ${st.c}">${esc(st.t)}</span></button>`).join("")}</div>`;
        h += `<div class="rack">${huis.map((b, i) => `<button class="cub${i === CUR ? " on" : ""}" data-i="${i}" aria-label="${esc(b.n)}">${bottle(b, "c" + i)}${cnt(b.id) > 1 ? `<span class="n">×${cnt(b.id)}</span>` : ""}${(st => st && (st.c === "now" || st.c === "over") ? `<span class="kdot" aria-hidden="true"></span>` : "")(status(b))}</button>`).join("")}</div>
<div class="car" id="car">${huis.map((b, i) => `<article class="slide" data-i="${i}"><div class="scene"><div class="arch"></div><span class="candle l"></span><span class="candle r"></span>${bottle(b, "s" + i, "bottle")}${photo(b)}<div class="plank"></div></div>
<div class="info"><span class="br">${esc(b.b || "")}</span><h3>${esc(b.n)}</h3>${pills(b)}${kbadge(b)}
<div class="acts"><span class="step"><button data-a="min" data-id="${esc(b.id)}" aria-label="Eén fles minder">−</button><b>${cnt(b.id)}</b><button data-a="plus" data-id="${esc(b.id)}" aria-label="Eén fles meer">+</button></span>
<button data-a="drink" data-id="${esc(b.id)}" aria-pressed="${!!drunk[b.id]}">${drunk[b.id] ? "Gedronken ✓" : "Opengedaan"}</button><button data-a="det" data-id="${esc(b.id)}">Details</button></div></div></article>`).join("")}</div>
<p class="pos" id="pos">${CUR + 1} / ${huis.length} · swipe tussen de flessen</p>`;
      }
    } else if (TAB === "proef") {
      const q = norm(CAPQ), list = dr.filter(b => !q || norm(b.n + " " + b.b + " " + (b.style || "")).includes(q)).sort((a, b) => (drunk[b.id].d || "") < (drunk[a.id].d || "") ? -1 : 1);
      h += `<input class="cel-q" type="search" id="capq" placeholder="Zoek in je proefrek" value="${esc(CAPQ)}" aria-label="Zoek in je proefrek">`;
      if (!dr.length) h += `<p class="cel-empty">Nog niets in je proefrek. Tik bij een bier op <b>Gedronken?</b>, voeg er een toe, of importeer je <b>Untappd</b>-check-ins via <b>+ Bier toevoegen</b>.</p>`;
      else h += `<div class="caps">${list.slice(0, CAPN).map(b => `<button class="capb" data-a="det" data-id="${esc(b.id)}">${RR.seal(b.b || b.n).replace('class="cap"', "")}<span>${esc(b.n)}</span>${drunk[b.id].s ? `<small>★ ${esc(drunk[b.id].s)}</small>` : ""}</button>`).join("")}</div>${list.length > CAPN ? `<button class="cel-btn more" data-a="more">Toon meer (${list.length - CAPN})</button>` : ""}`;
    } else if (TAB === "cijfers") {
      h += stats(dr);
    } else {
      h += wish.length ? `<div class="list">${wish.filter(b => b.rel).map(b => RR.row(RR.D.releases.find(r => r.id === b.id))).join("")}</div>` : `<p class="cel-empty">Nog niets op je verlanglijst. Tik bij een bier op <b>Op mijn lijst zetten</b>.</p>`;
    }
    app.innerHTML = h + "</div>";
    const car = $("#car"); if (car) { car.scrollLeft = car.children[CUR] ? car.children[CUR].offsetLeft - (car.clientWidth - car.children[CUR].clientWidth) / 2 : 0; car.addEventListener("scroll", onSwipe, {passive: true}) }
  };
  let sw = 0;
  const onSwipe = () => { cancelAnimationFrame(sw); sw = requestAnimationFrame(() => { const car = $("#car"); if (!car) return; const mid = car.scrollLeft + car.clientWidth / 2; let best = 0, bd = 1e9; [...car.children].forEach((s, i) => { const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - mid); if (d < bd) { bd = d; best = i } }); if (best !== CUR) { CUR = best; document.querySelectorAll(".cub").forEach(c => c.classList.toggle("on", +c.dataset.i === CUR)); const p = $("#pos"); if (p) p.textContent = `${CUR + 1} / ${car.children.length} · swipe tussen de flessen` } }) };
  const goSlide = i => { const car = $("#car"); if (!car || !car.children[i]) return; CUR = i; const s = car.children[i]; car.scrollTo({left: s.offsetLeft - (car.clientWidth - s.clientWidth) / 2, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}) };

  const refresh = () => { save(); RR.renderAll() };

  // ---------- bladen ----------
  const sheet = document.createElement("div"); sheet.className = "sheet"; sheet.hidden = true; document.body.appendChild(sheet);
  // venster: krijgt de focus, Tab blijft erin, Escape sluit, daarna terug naar de knop waarmee je het opende
  let BACK = null;
  const open = html => {
    if (sheet.hidden) BACK = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    sheet.innerHTML = `<div class="sh" role="dialog" aria-modal="true" aria-labelledby="shh"><button class="x" data-a="close" aria-label="Sluiten">✕</button>${html}</div>`;
    const h = sheet.querySelector("h3"); if (h) { h.id = "shh"; h.tabIndex = -1 } else sheet.firstChild.setAttribute("aria-label", "Venster");
    sheet.hidden = false; document.body.classList.add("sheet-open");
    requestAnimationFrame(() => { const f = sheet.querySelector("h3") || sheet.querySelector(".x"); if (f) f.focus({preventScroll: true}) });
  };
  let OCRRUN = 0;
  const close = () => { stopScan(); OCRRUN++; sheet.hidden = true; sheet.innerHTML = ""; document.body.classList.remove("sheet-open"); const b = BACK; BACK = null; if (b && b.isConnected) b.focus({preventScroll: true}) };
  document.addEventListener("keydown", e => {
    if (sheet.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return }
    if (e.key !== "Tab") return;
    const f = [...sheet.querySelectorAll('button:not([disabled]),a[href],input:not([type=hidden]):not([hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null || x === document.activeElement);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !sheet.contains(document.activeElement))) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && (document.activeElement === last || !sheet.contains(document.activeElement))) { e.preventDefault(); first.focus() }
  });
  sheet.addEventListener("click", e => { if (e.target === sheet) close() });

  const addMenu = () => open(`<h3>Bier toevoegen</h3><div class="opt">
<button data-a="photo">Foto van het etiket<span>De app leest de tekst op het etiket en zoekt het bier op</span></button>
<button data-a="scan">Streepjescode scannen<span>Richt je camera op de barcode van de fles</span></button>
<button data-a="form">Zelf invullen<span>Voor bieren zonder barcode of die niet gevonden worden</span></button>
<button data-a="untappd">Untappd-check-ins importeren<span>Met je export uit Untappd (CSV- of JSON-bestand)</span></button></div>`);

  const form = (pre = {}) => open(`<h3>${pre.id ? "Bier bewerken" : "Nieuw bier"}</h3><form class="frm" id="bf">
<label>Naam<input name="n" required value="${esc(pre.n || "")}" autocomplete="off"></label>
<label>Brouwerij<input name="b" value="${esc(pre.b || "")}" autocomplete="off"></label>
<div class="two"><label>Stijl<input name="style" value="${esc(pre.style || "")}" placeholder="bv. Tripel"></label><label>Alcohol<input name="abv" value="${esc(pre.abv || "")}" placeholder="bv. 8,5%"></label></div>
<div class="two"><label>Inhoud<input name="vol" value="${esc(pre.vol || "")}" placeholder="bv. 33 cl"></label><label>Prijs<input name="price" value="${esc(pre.price || "")}" placeholder="bv. €4,50"></label></div>
<label>Jaar (vintage of botteling)<input name="vin" value="${esc(pre.vin || "")}" placeholder="bv. ${YEAR - 2}" inputmode="numeric" maxlength="4" autocomplete="off"></label>
${pre.id ? "" : `<label class="chk"><input type="checkbox" name="huis" ${pre.drink ? "" : "checked"}> In mijn kelder (in huis)</label>
<label>Aantal flessen<input name="cnt" type="number" min="1" value="1" inputmode="numeric"></label>
<label class="chk"><input type="checkbox" name="drink" ${pre.drink ? "checked" : ""}> Al gedronken</label>`}
<input type="hidden" name="ean" value="${esc(pre.ean || "")}"><input type="hidden" name="eid" value="${esc(pre.id || "")}"><input type="hidden" name="x" value="${esc(JSON.stringify(pre.x || {}))}">
<button class="go2" type="submit">Bewaren</button><button class="look" type="button" data-a="look">Gegevens opzoeken</button><p class="note" id="bfnote">${esc(pre.note || "Tip: vul de naam in en tik op Gegevens opzoeken om stijl, alcohol en meer aan te vullen.")}</p></form>`);

  const submitForm = f => {
    const d = Object.fromEntries(new FormData(f)); if (!d.n.trim()) return;
    let x = {}; try { x = JSON.parse(d.x || "{}") } catch (e) {}
    const vin = /^(19[5-9]\d|20[0-4]\d)$/.test(String(d.vin || "").trim()) ? +d.vin.trim() : "";
    const fields = {n: d.n.trim(), b: d.b.trim(), style: d.style.trim(), abv: d.abv.trim(), vol: volume(d.vol), price: d.price.trim(), vin};
    for (const k of ["wd", "ibu", "rt", "rs", "rn", "ut", "img"]) if (x[k]) fields[k] = x[k];
    if (d.eid) { const b = beers.find(x => x.id === d.eid); if (b) Object.assign(b, fields); saveBeers(); close(); refresh(); return }
    const id = "c-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    beers.push({id, ...fields, ean: d.ean, src: d.ean ? "scan" : "zelf", added: today()}); saveBeers();
    if (d.huis) got[id] = Math.max(1, parseInt(d.cnt) || 1);
    if (d.drink) drunk[id] = {d: today(), s: null, c: 1};
    TAB = d.huis ? "huis" : d.drink ? "proef" : TAB; if (d.huis) CUR = 1e9;
    close(); refresh(); if (d.drink && !d.huis) details(id);
  };

  // meteen scoren na "Gedronken?": vijf sterren, of later
  let RATEBACK = null;
  const rateSheet = (id, back) => {
    const b = all().get(id); if (!b) return; RATEBACK = back || null;
    open(`<h3 id="shh">Hoe was hij?</h3><p class="note">${esc(b.n)}${b.b ? ` · ${esc(b.b)}` : ""}</p><div class="stars qstars">${[1, 2, 3, 4, 5].map(i => `<button data-a="qstar" data-id="${esc(id)}" data-s="${i}" aria-label="${i} ${i === 1 ? "ster" : "sterren"}">★</button>`).join("")}</div>
<p class="note">Je score komt in je proefrek en maakt "Past bij jou" slimmer.</p><div class="acts" style="margin-top:12px"><button class="cel-btn" data-a="close" style="color:#1d1208;border-color:#ead8bf">Later</button></div>`);
  };
  const details = id => {
    const b = all().get(id); if (!b) return; const d = drunk[id];
    const stars = d ? `<p class="note">Jouw score</p><div class="stars">${[1, 2, 3, 4, 5].map(i => `<button data-a="star" data-id="${esc(id)}" data-s="${i}" class="${d.s && num(d.s) >= i - .25 ? "on" : ""}" aria-label="${i} ster">★</button>`).join("")}</div>` : "";
    open(`<div class="det2">${picOf(b) ? `<div class="dphoto"><img src="${esc(picSrc(picOf(b)))}" alt="" referrerpolicy="no-referrer" decoding="async"></div>` : ""}<h3>${esc(b.n)}</h3><dl>
${b.b ? `<dt>Brouwerij</dt><dd>${esc(b.b)}</dd>` : ""}${RR.ok(b.style) ? `<dt>Stijl</dt><dd>${esc(b.style)}</dd>` : ""}${RR.ok(b.abv) ? `<dt>Alcohol</dt><dd>${esc(b.abv)}</dd>` : ""}${RR.ok(b.vol) ? `<dt>Inhoud</dt><dd>${esc(b.vol)}</dd>` : ""}${b.vin ? `<dt>Jaar</dt><dd>${esc(b.vin)}</dd>` : ""}${b.ibu ? `<dt>Bitterheid</dt><dd>${esc(b.ibu)} IBU</dd>` : ""}${b.rt ? `<dt>Score</dt><dd>${esc(String(b.rt).replace(".", ","))} / 5${b.rs ? ` op ${esc(b.rs)}` : ""}${b.rn ? ` <small>(${Number(b.rn).toLocaleString("nl-BE")} beoordelingen)</small>` : ""}</dd>` : ""}${b.ut ? `<dt>Untappd</dt><dd><a href="https://untappd.com/beer/${esc(b.ut)}" target="_blank" rel="noopener">Bekijk op Untappd</a></dd>` : ""}
<dt>In huis</dt><dd>${cnt(id)} ${cnt(id) === 1 ? "fles" : "flessen"}</dd>
${d ? `<dt>Gedronken</dt><dd>${d.d ? new Date(d.d + "T12:00:00").toLocaleDateString("nl-BE", {day: "numeric", month: "long", year: "numeric"}) : "ja"}${d.c > 1 ? ` · ${d.c} keer` : ""}${d.src === "untappd" ? " · uit Untappd" : ""}</dd>` : ""}
${b.ean ? `<dt>Barcode</dt><dd>${esc(b.ean)}</dd>` : ""}</dl>${stars}${cnt(id) || KEEP[id] || b.keep ? keepEdit(b) : ""}
<div class="acts" style="margin-top:14px"><button class="cel-btn" data-a="drink" data-id="${esc(id)}">${d ? "Niet gedronken" : "Gedronken"}</button>${cnt(id) ? "" : `<button class="cel-btn" data-a="plus" data-id="${esc(id)}">In kelder zetten</button>`}
${b.rel ? "" : `<button class="cel-btn" data-a="edit" data-id="${esc(id)}">Bewerken</button><button class="cel-btn danger" data-a="del" data-id="${esc(id)}">Verwijderen</button>`}</div></div>`);
  };

  // ---------- streepjescode ----------
  let reader = null;
  const loadZX = () => window.ZXing ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/zxing.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s) });
  const stopScan = () => { try { reader && reader.reset() } catch (e) {} reader = null };
  const scan = async () => {
    open(`<h3>Scan de barcode</h3><div class="vid"><video id="vid" playsinline muted autoplay></video><i></i></div><p class="msg" id="smsg">Camera starten…</p>
<div class="acts" style="margin-top:10px"><label class="cel-btn" style="display:inline-flex;align-items:center;color:#1d1208;border-color:#ead8bf">Of kies een foto<input type="file" accept="image/*" capture="environment" id="sfile" class="vh"></label><button class="cel-btn" style="color:#1d1208;border-color:#ead8bf" data-a="form">Zelf invullen</button></div>`);
    const msg = t => { const m = $("#smsg"); if (m) m.textContent = t };
    try { await loadZX() } catch (e) { msg("De scanner kon niet geladen worden. Controleer je internet."); return }
    reader = new ZXing.BrowserMultiFormatReader();
    try {
      await reader.decodeFromVideoDevice(undefined, "vid", (res) => { if (res) { const code = res.getText(); stopScan(); lookup(code) } });
      msg("Richt de camera op de streepjescode.");
    } catch (e) { msg("Geen toegang tot de camera. Sta de camera toe, of kies hieronder een foto van de barcode.") }
  };
  const scanFile = async file => {
    const m = $("#smsg"); if (m) m.textContent = "Foto lezen…";
    try { await loadZX(); const r = new ZXing.BrowserMultiFormatReader(); const url = URL.createObjectURL(file); const res = await r.decodeFromImageUrl(url); URL.revokeObjectURL(url); stopScan(); lookup(res.getText()) }
    catch (e) { if (m) m.textContent = "Geen barcode gevonden op de foto. Probeer van dichterbij, of vul het bier zelf in." }
  };
  const lookup = async (code, add = {}) => {
    open(`<h3>Opzoeken…</h3><p class="msg">Barcode ${esc(code)} opzoeken…</p>`);
    const known = beers.find(b => b.ean === code); if (known) { details(known.id); return }
    let pre = {ean: code}, src = [];
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_nl,product_name_fr,brands,quantity,nutriments,categories_tags`);
      const j = await r.json(); const p = j && j.status === 1 && j.product;
      if (p) {
        const ab = p.nutriments && (p.nutriments.alcohol_100g ?? p.nutriments.alcohol_value ?? p.nutriments.alcohol);
        Object.assign(pre, {n: p.product_name_nl || p.product_name || p.product_name_fr || "", b: String(p.brands || "").split(",")[0].trim(), vol: volume(p.quantity), abv: ab ? pct(ab) : "", style: styleFromTags(p.categories_tags)});
        src.push("Open Food Facts");
      }
    } catch (e) {}
    const addIn = p => { for (const k of ["abv", "vol", "vin"]) if (!p[k] && add[k]) p[k] = add[k]; if (add.img && !(p.x && p.x.img)) p.x = {...(p.x || {}), img: add.img}; return p };
    addIn(pre);
    if (!pre.n) { form({...pre, note: src.length ? "Gevonden zonder naam. Vul de naam in en tik op Gegevens opzoeken." : `Barcode ${code} staat niet in Open Food Facts. Vul de naam in en tik op Gegevens opzoeken, of vul alles zelf in.`}); return }
    open(`<h3>Opzoeken…</h3><p class="msg">${esc(pre.n)} gevonden. Stijl, alcohol en meer opzoeken…</p>`);
    const more = await enrich(pre);
    form({...addIn(more.pre), note: noteFor(src.concat(more.src))});
  };

  // ---------- gegevens aanvullen (alleen lege velden; niets verzinnen) ----------
  const pct = v => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) && n > 0 && n < 70 ? String(+n.toFixed(1)).replace(".", ",") + "%" : "" };
  const volume = q => {
    const m = String(q || "").toLowerCase().replace(",", ".").match(/([\d.]+)\s*(ml|cl|l)\b/); if (!m) return String(q || "").trim();
    const cl = m[2] === "ml" ? +m[1] / 10 : m[2] === "l" ? +m[1] * 100 : +m[1];
    return isFinite(cl) && cl > 0 ? String(+cl.toFixed(1)).replace(".", ",") + " cl" : String(q).trim();
  };
  const STYLES = [[/quadrupel|quadruple/, "Quadrupel"], [/tripel|triple/, "Tripel"], [/dubbel|dubbel|double-beer|dubbels/, "Dubbel"], [/imperial-stout/, "Imperial stout"], [/stout/, "Stout"], [/porter/, "Porter"], [/gueuze|geuze/, "Geuze"], [/kriek/, "Kriek"], [/lambic|lambiek/, "Lambiek"], [/saison/, "Saison"], [/neipa|new-england/, "NEIPA"], [/ipa|india-pale/, "IPA"], [/witbier|wheat|white-beer|blanche/, "Witbier"], [/oud-bruin|flanders-red|red-ale|rouge/, "Vlaams rood-bruin"], [/sour|zuur/, "Zuur bier"], [/amber/, "Amber"], [/blond|blonde/, "Blond"], [/pils|pilsner|lager/, "Pils"], [/trappist/, "Trappist"], [/abbey|abdij/, "Abdijbier"]];
  const styleFromTags = tags => { const t = (tags || []).filter(x => /beer|bier|biere|ale|lager|stout|porter|lambic|gueuze|kriek|saison|pils/.test(x)).join(" "); for (const [re, n] of STYLES) if (re.test(t)) return n; return "" };
  const WD = "https://www.wikidata.org/w/api.php?origin=*&format=json&";
  const wdGet = async q => { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000); try { const r = await fetch(WD + q, {signal: ctl.signal}); return r.ok ? await r.json() : null } finally { clearTimeout(to) } };
  const BEERY = /bier|beer|bière|biere|ale\b|stout|porter|trappist|brouw|brew|lambiek|lambic|geuze|gueuze|kriek|tripel|dubbel|saison|pils|ipa\b/i;
  const GENERIC = /^(bier|beer|biermerk|beer brand|merk|brand|product|alcoholische drank|alcoholic beverage|drank|drink|trappistenbier|trappist beer|abdijbier|abbey beer|speciaalbier|belgisch bier|belgian beer)$/i;
  const words = s => norm(s).split(" ").filter(w => w.length >= 3 && !/^(the|les|des|van|het|bier|beer|biere|brouwerij|brasserie|brewery|cl|ml)$/.test(w));
  const wikidata = async (n, b) => {
    const q = b && !norm(n).includes(norm(b)) ? `${b} ${n}` : n;
    let hits = [];
    for (const lang of ["nl", "en"]) {
      const j = await wdGet(`action=wbsearchentities&type=item&limit=7&language=${lang}&uselang=nl&search=${encodeURIComponent(q)}`);
      hits = (j && j.search || []).filter(h => BEERY.test(h.description || "")); if (hits.length) break;
    }
    const want = words(n);
    const hit = hits.find(h => { const l = words(h.label + " " + (h.aliases || []).join(" ") + " " + (h.match && h.match.text || "")); return want.length && want.every(w => l.includes(w)) }) || hits.find(h => { const l = words(h.label); return want.some(w => l.includes(w)) });
    if (!hit) return null;
    const e = await wdGet(`action=wbgetentities&props=claims&ids=${hit.id}`); const c = e && e.entities && e.entities[hit.id] && e.entities[hit.id].claims; if (!c) return null;
    const vals = p => (c[p] || []).map(x => x.mainsnak && x.mainsnak.datavalue && x.mainsnak.datavalue.value).filter(v => v != null);
    const ids = [...vals("P31").map(v => v.id), ...vals("P176").map(v => v.id), ...(c.P444 || []).flatMap(x => (x.qualifiers && x.qualifiers.P447 || []).map(q => q.datavalue && q.datavalue.value.id))].filter(Boolean);
    const L = {}; if (ids.length) { const l = await wdGet(`action=wbgetentities&props=labels&languages=nl|en&ids=${[...new Set(ids)].slice(0, 40).join("|")}`); for (const [k, v] of Object.entries(l && l.entities || {})) L[k] = (v.labels.nl || v.labels.en || {}).value || "" }
    const style = vals("P31").map(v => L[v.id]).find(x => x && !GENERIC.test(x)) || "";
    const abv = vals("P2665").map(v => pct(v.amount))[0] || "";
    const ibu = vals("P6088").map(v => Math.round(parseFloat(v.amount)))[0] || "";
    const brew = vals("P176").map(v => L[v.id]).find(Boolean) || "";
    let rt = "", rs = "", rn = "";
    for (const x of c.P444 || []) { const v = x.mainsnak.datavalue && x.mainsnak.datavalue.value; const m = /^([\d.]+)\/5$/.exec(v || ""); if (!m) continue; const src = (x.qualifiers && x.qualifiers.P447 || []).map(q => q.datavalue && L[q.datavalue.value.id]).find(Boolean) || ""; const cnt = (x.qualifiers && x.qualifiers.P7887 || []).map(q => q.datavalue && parseInt(q.datavalue.value.amount)).find(Boolean) || ""; if (!rt || /untappd/i.test(src)) { rt = m[1]; rs = src; rn = cnt } }
    const ut = vals("P13423")[0] || "";
    const img = vals("P18")[0] ? "https://commons.wikimedia.org/wiki/Special:FilePath/" + encodeURIComponent(vals("P18")[0].replace(/ /g, "_")) + "?width=600" : "";
    return {wd: hit.id, label: hit.label, style: style ? style.charAt(0).toUpperCase() + style.slice(1) : "", abv, ibu, brew, rt, rs, rn, ut: /^\d+$/.test(ut) ? ut : "", img};
  };
  const fromReleases = n => { const k = norm(n); return (RR.D ? RR.D.releases : []).find(r => norm(r.n) === k || norm(r.b + " " + r.n) === k) };
  const enrich = async pre => {
    pre = {...pre}; const src = []; const x = Object.assign({}, pre.x);
    const rel = pre.n && fromReleases(pre.n);
    if (rel) { for (const f of ["abv", "vol"]) if (!pre[f] && RR.ok(rel[f])) pre[f] = rel[f]; if (!pre.b) pre.b = rel.b; if (!pre.price && RR.ok(rel.price)) pre.price = rel.price; src.push("de releaselijst" + (rel.shop && rel.shop.n ? ` (prijs bij ${rel.shop.n})` : "")) }
    try {
      const w = pre.n && await wikidata(pre.n, pre.b);
      if (w) {
        const filled = [];
        if (!pre.style && w.style) { pre.style = w.style; filled.push("stijl") }
        if (!pre.abv && w.abv) { pre.abv = w.abv; filled.push("alcohol") }
        if (!pre.b && w.brew) { pre.b = w.brew; filled.push("brouwerij") }
        Object.assign(x, {wd: w.wd}, w.ibu ? {ibu: w.ibu} : {}, w.rt ? {rt: w.rt, rs: w.rs, rn: w.rn} : {}, w.ut ? {ut: w.ut} : {}, w.img ? {img: w.img} : {});
        if (w.ibu) filled.push("bitterheid"); if (w.rt) filled.push("score"); if (w.img) filled.push("foto");
        src.push(`Wikidata${filled.length ? " (" + filled.join(", ") + ")" : ""}`);
      }
    } catch (e) {}
    pre.x = x; return {pre, src};
  };
  const lookForm = async btn => {
    const f = btn.closest("form"), note = $("#bfnote"), v = k => f.elements[k] ? f.elements[k].value.trim() : "";
    if (!v("n")) { note.textContent = "Vul eerst de naam van het bier in."; f.elements.n.focus(); return }
    btn.disabled = true; note.textContent = "Opzoeken…";
    let x = {}; try { x = JSON.parse(v("x") || "{}") } catch (e) {}
    const {pre, src} = await enrich({n: v("n"), b: v("b"), style: v("style"), abv: v("abv"), vol: v("vol"), price: v("price"), x});
    for (const k of ["b", "style", "abv", "vol", "price"]) if (f.elements[k] && !f.elements[k].value.trim() && pre[k]) f.elements[k].value = pre[k];
    f.elements.x.value = JSON.stringify(pre.x || {});
    note.textContent = noteFor(src); btn.disabled = false;
  };
  const noteFor = src => src.length ? `Gevonden via ${src.join(" en ")}. Controleer de gegevens en tik op Bewaren.` : "Niets extra gevonden. Vul aan wat je weet en tik op Bewaren.";

  // ---------- foto van het etiket: tekstherkenning op het toestel zelf (Tesseract, gratis) ----------
  const abs = p => new URL(p, location.href).href;
  const loadJS = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s) });
  let TW = null, OCRLOG = null;
  const ocrWorker = async () => {
    if (!window.Tesseract) await loadJS("vendor/tesseract/tesseract.min.js");
    if (!TW) TW = Tesseract.createWorker("eng", 1, {workerPath: abs("vendor/tesseract/worker.min.js"), corePath: abs("vendor/tesseract/core"), langPath: abs("vendor/tesseract/lang"), logger: m => OCRLOG && OCRLOG(m)})
      .then(async w => { await w.setParameters({tessedit_pageseg_mode: "11"}); return w });
    try { return await TW } catch (e) { TW = null; throw e }
  };
  const pickPhoto = () => {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.hidden = true;
    i.addEventListener("change", () => { const f = i.files && i.files[0]; i.remove(); if (f) readLabel(f) });
    document.body.appendChild(i); i.click();
  };
  const loadImg = async file => {
    try { return await createImageBitmap(file, {imageOrientation: "from-image"}) } catch (e) {}
    const url = URL.createObjectURL(file);
    try { const im = new Image(); im.src = url; await im.decode(); return im } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
  };
  // verkleinen, grijs maken en het contrast uitrekken: dat leest beter
  const prep = async file => {
    const im = await loadImg(file), W = im.width, H = im.height, k = Math.min(1, 1800 / Math.max(W, H));
    const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext("2d", {willReadFrequently: true}); g.drawImage(im, 0, 0, c.width, c.height);
    const t = document.createElement("canvas"), tk = Math.min(1, 320 / Math.max(W, H)); t.width = Math.round(W * tk); t.height = Math.round(H * tk);
    t.getContext("2d").drawImage(im, 0, 0, t.width, t.height);
    const thumb = t.toDataURL("image/jpeg", .72);
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data, hist = new Uint32Array(256), n = px.length / 4;
    for (let i = 0; i < px.length; i += 4) { const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 | 0; px[i] = y; hist[y]++ }
    let lo = 0, hi = 255, acc = 0; for (; lo < 255 && (acc += hist[lo]) < n * .02; lo++); acc = 0; for (; hi > 0 && (acc += hist[hi]) < n * .02; hi--);
    const span = Math.max(30, hi - lo);
    for (let i = 0; i < px.length; i += 4) { const v = Math.max(0, Math.min(255, (px[i] - lo) * 255 / span)); px[i] = px[i + 1] = px[i + 2] = v }
    g.putImageData(d, 0, 0);
    return {c, thumb};
  };
  // wat op het etiket staat: alcohol en inhoud (alleen als het er echt staat)
  const labelFacts = txt => {
    const f = {}, t = txt.replace(/[Oo](?=[.,]?\d*\s*%)/g, "0");
    const a = t.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:vol|alc|abv)/i) || t.match(/(?:alc|abv)[^\d]{0,8}(\d{1,2}(?:[.,]\d{1,2})?)\s*%/i) || t.match(/(\d{1,2}[.,]\d{1,2})\s*%/);
    if (a) { const v = parseFloat(a[1].replace(",", ".")); if (v >= .5 && v <= 20) f.abv = pct(v) }
    const v = t.match(/\b(\d{2,3}(?:[.,]\d)?)\s*c\s*l\b/i) || t.match(/\b(\d{3,4})\s*m\s*l\b/i);
    // jaartal: met "vintage", "botteling", "brassin" ... ervoor, of het enige jaartal op het etiket
    const yk = t.match(/(?:vintage|millésime|millesime|botteling|bottled|brassin|oogst|harvest|seizoen|season)\D{0,6}((?:19[5-9]|20[0-4])\d)(?!\d)/i), ys = [...new Set(t.match(/(?<!\d)(?:19[5-9]|20[0-4])\d(?!\d)/g) || [])].filter(y => +y <= YEAR);
    if (yk && +yk[1] <= YEAR) f.vin = yk[1]; else if (ys.length === 1) f.vin = ys[0];
    if (v) { const cl = volume(v[0].replace(/\s+/g, "")); if (/^(2[0-9]|3[0-9]|4[0-9]|50|7[05]|150)(,\d)? cl$/.test(cl)) f.vol = cl }
    return f;
  };
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q } return p[b.length] };
  const near = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1) || (a.length >= 8 && b.length >= 8 && lev(a, b) <= 2);
  // deel van de woorden in de naam dat ook op het etiket staat
  const overlap = (name, toks) => { const w = words(name); if (!w.length) return {f: 0, long: false}; const hit = w.filter(x => toks.some(o => near(x, o))); return {f: hit.length / w.length, long: hit.some(x => x.length >= 4)} };
  let OCR = null;
  const ocrSay = (t, pctDone) => { const m = $("#omsg"); if (m) m.textContent = t + (pctDone != null ? ` ${Math.round(pctDone * 100)}%` : "") };
  const readLabel = async file => {
    const run = ++OCRRUN;
    open(`<h3>Etiket lezen</h3><div class="ocr-pv" id="opv"></div><p class="msg" id="omsg">Foto klaarmaken…</p><p class="note">De tekstherkenning draait op je toestel zelf. De eerste keer laadt ze ongeveer 7 MB; daarna gaat het sneller.</p>`);
    let img;
    try { img = await prep(file) } catch (e) { if (run === OCRRUN) ocrFail("Deze foto kan ik niet openen."); return }
    if (run !== OCRRUN) return;
    const pv = $("#opv"); if (pv) pv.innerHTML = `<img src="${esc(img.thumb)}" alt="">`;
    const ST = {"loading tesseract core": "Tekstherkenning laden…", "initializing tesseract": "Tekstherkenning starten…", "loading language traineddata": "Taalbestand laden…", "initializing api": "Tekstherkenning starten…", "recognizing text": "Tekst lezen…"};
    OCRLOG = m => { if (run === OCRRUN && ST[m.status]) ocrSay(ST[m.status], m.status === "recognizing text" || /loading/.test(m.status) ? m.progress : null) };
    let data;
    try { ocrSay("Tekstherkenning laden…"); const w = await ocrWorker(); if (run !== OCRRUN) return; ocrSay("Tekst lezen…"); data = (await w.recognize(img.c, {}, {text: true, blocks: true})).data }
    catch (e) { if (run === OCRRUN) ocrFail("De tekstherkenning kon niet geladen worden. Controleer je internet en probeer opnieuw."); return }
    if (run !== OCRRUN) return;
    const raw = (data.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || []));
    const lines = raw.map(l => ({t: String(l.text || "").replace(/[^\p{L}\p{N}%.,'&\- ]+/gu, " ").replace(/\s+/g, " ").trim(), c: l.confidence || 0, h: l.bbox ? l.bbox.y1 - l.bbox.y0 : 10}))
      .filter(l => l.c >= 35 && (l.t.match(/\p{L}/gu) || []).length >= 3);
    lines.forEach((l, i) => l.i = i); lines.forEach(l => l.w = l.h * l.c / 100 * Math.min(1, (l.t.match(/\p{L}/gu) || []).length / 4));
    const big = [...lines].sort((a, b) => b.w - a.w);
    const facts = labelFacts(String(data.text || ""));
    const toks = [...new Set(lines.flatMap(l => words(l.t)))];
    OCR = {lines: big, facts, thumb: img.thumb, cands: []};
    if (!toks.length) { ocrFail("Ik kon geen tekst lezen op deze foto.", true); return }
    ocrSay("Bier opzoeken…");
    // 1. eigen bieren en de releaselijst
    const seen = new Set(), cands = [];
    for (const b of all().values()) {
      const k = norm(b.n + "|" + b.b); if (seen.has(k)) continue; seen.add(k);
      const o = overlap(b.n, toks); if (o.f < .66 || !o.long) continue;
      const ob = b.b ? overlap(b.b, toks).f : 0;
      cands.push({k: b.rel ? "rel" : "own", id: b.id, n: b.n, b: b.b || "", s: o.f * 2 + ob + .5});
    }
    // 2. Wikidata en Open Food Facts met de grootste regels
    const qs = [...new Set([big.slice(0, 2).map(l => l.t).join(" "), ...big.slice(0, 3).map(l => l.t)].filter(q => q.length >= 3))].slice(0, 4);
    const wd = qs.map(q => wdGet(`action=wbsearchentities&type=item&limit=7&language=nl&uselang=nl&search=${encodeURIComponent(q)}`).then(j => (j && j.search || []).filter(h => BEERY.test(h.description || ""))));
    const off = (async () => {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
      try { const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&search_simple=1&page_size=12&fields=code,product_name,product_name_nl,brands,categories_tags&search_terms=${encodeURIComponent(qs[0] || "")}`, {signal: ctl.signal}); const j = r.ok ? await r.json() : null; return (j && j.products || []).filter(p => p.code && ((p.categories_tags || []).some(c => /beer|bier|biere/.test(c)) || BEERY.test(p.product_name_nl || p.product_name || ""))) } finally { clearTimeout(to) }
    })();
    const [wr, orr] = await Promise.allSettled([Promise.allSettled(wd), off]);
    if (run !== OCRRUN) return;
    for (const h of (wr.value || []).flatMap(x => x.status === "fulfilled" ? x.value : [])) {
      if (seen.has("wd" + h.id)) continue; seen.add("wd" + h.id);
      const o = overlap(h.label || "", toks); if (o.f < .5 || !o.long) continue;
      if (cands.some(c => norm(c.n) === norm(h.label))) continue;
      cands.push({k: "wd", n: h.label, b: "", sub: h.description || "", s: o.f * 2});
    }
    for (const p of orr.status === "fulfilled" ? orr.value : []) {
      const n = p.product_name_nl || p.product_name || ""; if (!n || seen.has("off" + p.code)) continue; seen.add("off" + p.code);
      const o = overlap(n, toks); if (o.f < .5 || !o.long) continue;
      const b = String(p.brands || "").split(",")[0].trim();
      if (cands.some(c => norm(c.n) === norm(n) && (!c.b || !b || norm(c.b) === norm(b)))) continue;
      cands.push({k: "off", code: p.code, n, b, s: o.f * 2 + (b ? overlap(b, toks).f : 0) - .2});
    }
    OCR.cands = cands.sort((a, b) => b.s - a.s).slice(0, 6);
    ocrResults();
  };
  const SRCN = {own: "Al in je lijst", rel: "Uit de releaselijst", wd: "Wikidata", off: "Open Food Facts"};
  const ocrRead = () => OCR.lines.slice(0, 4).map(l => l.t).join(" · ");
  const ocrResults = () => {
    const c = OCR.cands, f = OCR.facts;
    const facts = [f.abv && `alcohol ${f.abv}`, f.vol && f.vol, f.vin && `jaar ${f.vin}`].filter(Boolean).join(", ");
    open(`<h3>${c.length ? "Bedoel je…?" : "Niet gevonden"}</h3><div class="ocr-pv"><img src="${esc(OCR.thumb)}" alt=""><p><small>Gelezen</small>${esc(ocrRead())}${facts ? `<small>Op het etiket: ${esc(facts)}</small>` : ""}</p></div>
${c.length ? "" : `<p class="note">Ik las tekst, maar vond geen bier dat ermee overeenkomt. Gebruik de gelezen tekst als naam, of probeer een foto van dichterbij.</p>`}
<div class="opt">${c.map((x, i) => `<button data-a="ocrpick" data-i="${i}">${esc(x.n)}<span>${esc([x.b, x.sub, SRCN[x.k]].filter(Boolean).join(" · "))}</span></button>`).join("")}
<button data-a="ocrtext">Gebruik de gelezen tekst<span>Naam: ${esc(ocrName())}</span></button>
<button data-a="photo">Nieuwe foto<span>Recht voor het etiket, goed licht, de naam groot in beeld</span></button>
<button data-a="form">Zelf invullen<span>Tip op iPhone: tik in het naamveld op Tekst scannen</span></button></div>`);
  };
  const ocrFail = (t, tips) => open(`<h3>Etiket lezen</h3>${OCR && OCR.thumb ? `<div class="ocr-pv"><img src="${esc(OCR.thumb)}" alt=""></div>` : ""}<p class="msg">${esc(t)}</p>
${tips ? `<p class="note">Neem de foto recht voor het etiket, met goed licht, en zorg dat de naam groot in beeld staat. Sierlijke of gebogen letters lukken soms niet.</p>` : ""}
<div class="opt"><button data-a="photo">Nieuwe foto</button><button data-a="scan">Streepjescode scannen</button><button data-a="form">Zelf invullen<span>Tip op iPhone: tik in het naamveld op Tekst scannen</span></button></div>`);
  // gekozen: aanvullen zoals bij een barcode; wat op het etiket staat en de foto gaan mee
  const ocrFinish = async (pre, src) => {
    const run = OCRRUN, {facts, thumb} = OCR;
    open(`<h3>Opzoeken…</h3><p class="msg">${esc(pre.n)}: stijl, alcohol en meer opzoeken…</p>`);
    const more = await enrich(pre); if (run !== OCRRUN) return;
    const p = more.pre, got2 = [];
    for (const k of ["abv", "vol", "vin"]) if (!p[k] && facts[k]) { p[k] = facts[k]; got2.push(k === "abv" ? "alcohol" : k === "vol" ? "inhoud" : "jaar") }
    if (!(p.x && p.x.img) && thumb) { p.x = {...(p.x || {}), img: thumb}; got2.push("je foto") }
    const s = src.concat(more.src); if (got2.length) s.push(`het etiket (${got2.join(", ")})`);
    form({...p, note: noteFor(s)});
  };
  const ocrPick = i => {
    const c = OCR && OCR.cands[i]; if (!c) return;
    if (c.k === "own" || c.k === "rel") { details(c.id); return }
    if (c.k === "off") { lookup(c.code, {...OCR.facts, img: OCR.thumb}); return }
    ocrFinish({n: c.n}, []);
  };
  // de grootste regels (in leesvolgorde) vormen de naam; HOOFDLETTERS worden gewone woorden
  const ocrName = () => { const L = OCR.lines, mx = L[0].h; const t = L.filter(l => l.h >= mx * .6 && !/%|\bcl\b/i.test(l.t)).slice(0, 3).sort((a, b) => a.i - b.i).map(l => l.t).join(" ") || L[0].t; return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, m => m.toUpperCase()).replace(/\b[ivxl]{2,5}\b/gi, m => m.toUpperCase()) : t };
  const ocrText = () => { if (OCR && OCR.lines[0]) ocrFinish({n: ocrName()}, []) };

  // ---------- Untappd-import ----------
  const parseCSV = t => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = "" } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = "" } else f += c } if (f || row.length) { row.push(f); rows.push(row) } const hd = (rows.shift() || []).map(h => h.trim().toLowerCase()); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(hd.map((h, i) => [h, r[i]]))) };
  const untappd = () => open(`<h3>Untappd importeren</h3>
<p class="note">Met <b>Untappd Insider</b> kan je je check-ins exporteren: in Untappd via je profiel → <b>Download History</b> (CSV of JSON). Bewaar het bestand op je iPhone en kies het hieronder.</p>
<div class="frm" style="margin-top:12px"><label class="go2" style="display:grid;place-items:center;color:#fff;cursor:pointer">Kies je Untappd-bestand<input type="file" id="ufile" accept=".csv,.json,text/csv,application/json" class="vh"></label></div><p class="msg" id="umsg"></p>`);
  const importUntappd = async file => {
    const m = $("#umsg"), say = t => { if (m) m.textContent = t };
    let rows; try { const t = await file.text(); rows = /^\s*[\[{]/.test(t) ? JSON.parse(t) : parseCSV(t); if (!Array.isArray(rows)) rows = rows.checkins || rows.items || [] } catch (e) { say("Dit bestand kan ik niet lezen. Kies de CSV- of JSON-export van Untappd."); return }
    const g = k => r => r[k] ?? r[k.replace(/_/g, " ")] ?? "";
    const name = g("beer_name"), brew = g("brewery_name"), type = g("beer_type"), abv = g("beer_abv"), score = g("rating_score"), when = g("created_at"), bid = g("bid");
    if (!rows.length || !rows.some(r => name(r))) { say("Geen check-ins gevonden in dit bestand. Is het de export van Untappd?"); return }
    const rel = RR.D ? RR.D.releases : [], byKey = new Map(beers.map(b => [b.utb || norm(b.n + "|" + b.b), b]));
    // opnieuw importeren telt niets dubbel: per bier onthouden we hoeveel Untappd-check-ins al meetellen (uc).
    // Een export bevat je hele geschiedenis, dus het aantal in het bestand vervangt het vorige aantal.
    let n = 0, nb = 0; const per = new Map(), seenCk = new Set();
    rows.forEach(r => {
      const nm = String(name(r)).trim(); if (!nm) return;
      const ck = String(r.checkin_id || r.checkin_url || "") || [bid(r), nm, when(r)].join("|"); if (seenCk.has(ck)) return; seenCk.add(ck); n++;
      const br = String(brew(r)).trim(), key = String(bid(r) || "") || norm(nm + "|" + br);
      const bw = words(br), relHit = rel.find(x => norm(x.n) === norm(nm) && (!bw.length || !x.b || words(x.b).some(w => bw.includes(w))));
      let id = relHit && relHit.id;
      if (!id) { let b = byKey.get(key); if (!b) { b = {id: "u-" + (bid(r) || hash(key)), n: nm, b: br, style: String(type(r)).trim(), abv: abv(r) ? String(abv(r)).replace(".", ",") + "%" : "", vol: "", src: "untappd", utb: key, added: today()}; beers.push(b); byKey.set(key, b); nb++ } id = b.id }
      const d = String(when(r)).slice(0, 10), sc = parseFloat(score(r)) || null, p = per.get(id) || {k: 0, d: "", s: null, s0: null};
      p.k++; if (d >= p.d) { p.d = d; if (sc) p.s = sc } if (sc && !p.s0) p.s0 = sc; per.set(id, p);
    });
    per.forEach((p, id) => {
      const cur = drunk[id], s = p.s || p.s0;
      if (!cur) { drunk[id] = {d: p.d, s, c: p.k, uc: p.k, src: "untappd"}; return }
      const old = cur.uc != null ? cur.uc : cur.src === "untappd" ? (cur.c || 1) : 0, uc = Math.max(old, p.k);
      cur.c = Math.max(1, (cur.c || 1) - old + uc); cur.uc = uc;
      if (p.d > (cur.d || "")) { cur.d = p.d; if (s) cur.s = s } else if (!cur.s && s) cur.s = s;
    });
    saveBeers(); TAB = "proef"; refresh();
    say(`${n} check-ins gelezen: ${Object.keys(drunk).length} bieren in je proefrek (${nb} nieuw).`);
  };

  // ---------- klikken ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-a],[data-tab],.cub,.kgo,.drk"); if (!t) return;
    if (t.classList.contains("drk")) { const id = t.dataset.id; if (drunk[id]) delete drunk[id]; else drunk[id] = {d: today(), s: null, c: 1}; refresh(); document.querySelectorAll(`.drk[data-id="${CSS.escape(id)}"]`).forEach(x => { x.setAttribute("aria-pressed", !!drunk[id]); x.textContent = drunk[id] ? "Gedronken ✓" : "Gedronken?" }); if (drunk[id]) rateSheet(id, t); return }
    if (t.dataset.tab && t.closest("#kelderapp")) { TAB = t.dataset.tab; CUR = 0; render(); return }
    if (t.classList.contains("cub") || t.classList.contains("kgo")) { goSlide(+t.dataset.i); if (t.classList.contains("kgo")) { const c = $("#car"); if (c) c.scrollIntoView({behavior: "smooth", block: "center"}) } return }
    const a = t.dataset.a, id = t.dataset.id; if (!a || !(t.closest("#kelderapp") || t.closest(".sheet"))) return;
    if (a === "add") addMenu(); else if (a === "close") close(); else if (a === "scan") scan(); else if (a === "form") { stopScan(); form() } else if (a === "untappd") untappd(); else if (a === "photo") pickPhoto(); else if (a === "ocrpick") ocrPick(+t.dataset.i); else if (a === "ocrtext") ocrText(); else if (a === "look") lookForm(t);
    else if (a === "more") { CAPN += 120; render() }
    else if (a === "advies") adviceSheet();
    else if (a === "det") details(id);
    else if (a === "plus") { got[id] = cnt(id) + 1; refresh(); if (!sheet.hidden) details(id) }
    else if (a === "min") { const c = cnt(id) - 1; if (c > 0) got[id] = c; else if (confirm("Laatste fles: uit je kelder halen?")) delete got[id]; refresh() }
    else if (a === "drink") { if (drunk[id]) delete drunk[id]; else drunk[id] = {d: today(), s: null, c: 1}; refresh(); if (!sheet.hidden) details(id); else if (drunk[id]) rateSheet(id, t) }
    else if (a === "qstar") { const d = drunk[id]; if (d) { d.s = +t.dataset.s; save(); RR.renderAll() } close(); if (RATEBACK && RATEBACK.isConnected) RATEBACK.focus() }
    else if (a === "star") { const s = +t.dataset.s; drunk[id].s = drunk[id].s && Math.round(num(drunk[id].s)) === s ? null : s; save(); render(); details(id) }
    else if (a === "edit") form(beers.find(b => b.id === id));
    else if (a === "del") { if (!confirm("Dit bier helemaal verwijderen?")) return; beers = beers.filter(b => b.id !== id); delete got[id]; delete drunk[id]; delete fav[id]; saveBeers(); close(); refresh() }
  });
  document.addEventListener("submit", e => { if (e.target.id === "bf") { e.preventDefault(); submitForm(e.target) } });
  document.addEventListener("change", e => { const t = e.target; if (t.dataset && t.dataset.keep) { const id = t.dataset.id, v = parseInt(t.value, 10); const k = KEEP[id] || (KEEP[id] = {}); if (v >= 1990 && v <= 2100) k[t.dataset.keep] = v; else delete k[t.dataset.keep]; if (!k.a && !k.z) delete KEEP[id]; saveKeep(); render(); return } });
  document.addEventListener("change", e => { if (e.target.id === "sfile" && e.target.files[0]) scanFile(e.target.files[0]); if (e.target.id === "ufile" && e.target.files[0]) importUntappd(e.target.files[0]) });
  document.addEventListener("input", e => { if (e.target.id === "capq") { CAPQ = e.target.value; const pos = e.target.selectionStart; render(); const q = $("#capq"); q.focus(); q.setSelectionRange(pos, pos) } });

  window.RRK = {render, details, beers: () => [...all().values()].filter(b => !b.rel), inCellar: id => cnt(id) > 0};
  if (RR.D) render();
})();

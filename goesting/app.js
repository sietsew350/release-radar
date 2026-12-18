import {iso, vanIso, dagenTussen, weetjeVan, kies, plantOver, plantAntwoord, pak, leesLink, schoon, voegSamen, bieren} from "./logica.js";
const $ = (s, e = document) => e.querySelector(s), app = $("#app"), dlg = $("#dlg");
const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const SLEUTEL = "goesting-v1";
let S = schoon({}), D = {uit: [], weet: [], plant: [], bier: null}, weer = null, tab = null, alle = false, planAlles = false;
try { S = schoon(JSON.parse(localStorage.getItem(SLEUTEL) || "{}")); } catch {}
const bewaar = () => { try { localStorage.setItem(SLEUTEL, JSON.stringify(S)); } catch { toast("Bewaren lukt niet op dit toestel"); } };
const nu = () => new Date();
const I = {
  koffie: '<path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 11h2a2 2 0 0 1 0 5h-2M8 3v3M12 3v3"/>', hart: '<path d="M12 20s-7-4.600-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.400-7 10-7 10z"/>',
  klok: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>', plant: '<path d="M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 8-8 7zM12 15c0-3-2.500-5-7-5 0 4 2.500 6 7 5z"/>', ons: '<path d="M5 4h14v16l-7-4-7 4z"/>', pijl: '<path d="m9 5 7 7-7 7"/>', kruis: '<path d="M6 6l12 12M18 6 6 18"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const TABS = [["vandaag", "Vandaag", "koffie"], ["kiezen", "Kiezen", "hart"], ["optijd", "Op tijd", "klok"], ["planten", "Planten", "plant"], ["ons", "Ons", "ons"]];
const dagTekst = (d, o = {weekday: "long", day: "numeric", month: "long"}) => new Intl.DateTimeFormat("nl-BE", o).format(d);
const kort = s => { const d = vanIso(s), n = dagenTussen(nu(), d); return n === 0 ? "Vandaag" : n === 1 ? "Morgen" : dagTekst(d, {day: "numeric", month: "short"}); };
const meervoud = (n, e, m) => `${n} ${n === 1 ? e : m}`;
let tt; function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("aan"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("aan"), 2600); }
const kaartLink = q => "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(q);
const zoekLink = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
const buiten = (u, t, k = "knop klein") => /^https:\/\//.test(u || "") ? `<a class="${k}" href="${E(u)}" target="_blank" rel="noopener">${t}</a>` : "";

// Weer: zaterdag, of vandaag als het weekend is.
const weerDag = () => { const d = nu(), w = d.getDay(); return w === 0 || w === 6 ? d : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6 - w); };
async function haalWeer() {
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=51.21&longitude=3.22&daily=precipitation_probability_max,precipitation_sum,temperature_2m_max&timezone=Europe%2FBrussels&forecast_days=8");
    const j = await r.json(), i = j.daily.time.indexOf(iso(weerDag())); if (i < 0) return;
    weer = {kans: j.daily.precipitation_probability_max[i], mm: j.daily.precipitation_sum[i], graden: Math.round(j.daily.temperature_2m_max[i])};
    if (!tab) tab = weer.kans >= 60 && weer.mm >= 1 ? "nat" : "droog"; toon(false);
  } catch {}
}
const weerTekst = () => weer && weer.kans != null ? `${dagTekst(weerDag(), {weekday: "long"}).replace(/^./, c => c.toUpperCase())} rond Brugge: ${weer.graden}°, ${weer.kans}% kans op regen` : "Kies zelf: droog of nat";

const msg = u => S.ik[u.id] && S.zij[u.id] ? "Jullie willen dit allebei" : S.ik[u.id] ? "Jij wil dit" : S.zij[u.id] ? "Je lief wil dit" : "";
const plantLijst = () => D.plant.map(p => ({p, over: plantOver(p, S.planten[p.id], nu())}));
const teDoen = () => plantLijst().filter(x => x.over === null || x.over <= 0);
const rij = (h, img, t, s) => `<a class="rij" href="#${h}"><img src="img/${img}.webp" alt=""><span class="t"><b>${t}</b><span>${s}</span></span>${svg("pijl")}</a>`;

const V = {
  vandaag() {
    const d = nu(), w = weetjeVan(D.weet, d), u = kies(D.uit, tab || "droog", weerDag(), S)[0], n = teDoen().length;
    const b = D.bier && bieren(D.bier, d), gevolgd = b && b.agenda.find(c => S.volg[c.id] && c.date), nieuw = b && b.nieuw[0];
    const reis = S.reizen.filter(r => r.van && (r.tot || r.van) >= iso(d)).sort((x, y) => x.van < y.van ? -1 : 1)[0], over = reis && dagenTussen(d, vanIso(reis.van));
    return `<div class="held" id="held"><img src="img/heide.webp" alt="Stoomtrein op een viaduct boven een mistige vallei"><div class="merk"><b>Goesting</b><span class="sm">${E(dagTekst(d))}</span></div></div>
    <section class="weet">${w ? `<p class="amb">Wist je dat</p><h1>${E(w.w)}</h1><p class="u">${E(w.u)}</p>` : ""}</section><div class="pad">
    ${reis && over <= 60 ? rij("ons", "namib", E(reis.naam), over > 0 ? `Nog ${meervoud(over, "dag", "dagen")}` : "Geniet ervan") : ""}
    ${u ? rij("kiezen", u.img, E(u.naam), msg(u) || `Idee voor ${iso(weerDag()) === iso(d) ? "vandaag" : "zaterdag"}, ± ${u.min} min rijden`) : ""}
    ${gevolgd ? rij("optijd", "bier", E(gevolgd.title), E(kort(gevolgd.date))) : nieuw ? rij("optijd", "bier", E(`${nieuw.b} ${nieuw.n}`), `Nieuw bij ${E(nieuw.shop.n)}`) : ""}
    ${rij("planten", "planten", n ? `${meervoud(n, "plant vraagt", "planten vragen")} aandacht` : "Je planten zijn in orde", n ? "Voel even aan de aarde" : "Niets te doen vandaag")}</div>`;
  },
  kiezen() {
    const t = tab || "droog", l = alle ? D.uit.filter(u => u.weer === t && (!u.tot || u.tot >= iso(nu()))) : kies(D.uit, t, weerDag(), S);
    return `<header class="kop"><h1>Waar hebben jullie goesting in?</h1><p>${E(weerTekst())}</p></header><div class="pad">
    <div class="tabs" role="group" aria-label="Weer"><button data-tab="droog" aria-pressed="${t === "droog"}">Als het droog is</button><button data-tab="nat" aria-pressed="${t === "nat"}">Als het regent</button></div>
    ${l.map(u => `<article class="kaart"><img src="img/${E(u.img)}.webp" alt=""><button class="in" data-uit="${E(u.id)}"><h2>${E(u.naam)}</h2><span>${E(u.tekst)}</span><span>± ${u.min} min${msg(u) ? `, <span class="m" style="display:inline">${msg(u).replace(/^J/, "j")}</span>` : ""}</span></button><button class="hart" data-hart="${E(u.id)}" aria-pressed="${!!S.ik[u.id]}" aria-label="Hartje voor ${E(u.naam)}">${svg("hart")}</button></article>`).join("") || `<p class="leeg">Geen ideeën meer in deze lijst.</p>`}
    <div class="kn"><button class="knop" data-alle>${alle ? "Toon alleen de ideeën van vandaag" : "Toon alle uitstappen"}</button></div>
    <section class="hint"><h3>Samen kiezen</h3><p class="mut sm" style="margin-top:4px">Stuur je hartjes via WhatsApp. De ander opent de link en ziet meteen wat jullie allebei willen.</p><div class="kn"><button class="knop vol" data-deel>Stuur mijn hartjes</button><button class="knop" data-plak>Ik kreeg een link</button></div></section></div>`;
  },
  optijd() {
    if (!D.bier) return `<header class="top"><img src="img/bier.webp" alt=""><div class="kop"><h1>Op tijd erbij</h1><p>De bierlijst is nu niet bereikbaar.</p></div></header><div class="pad"><button class="knop" data-herlaad>Probeer opnieuw</button></div>`;
    const b = bieren(D.bier, nu()), l = b.nieuw.slice(0, alle ? 24 : 6);
    return `<header class="top"><img src="img/bier.webp" alt="Drie flessen in warm licht"><div class="kop"><h1>Op tijd erbij</h1><p>Bijgewerkt op ${E(dagTekst(vanIso(D.bier.updated), {day: "numeric", month: "long"}))}</p></div></header><div class="pad">
    <section><h2 style="margin-bottom:10px">Binnenkort</h2>${b.agenda.map(c => `<article class="drop"><div class="d">${E(c.date ? kort(c.date) : c.when)}</div><div class="t"><b>${E(c.title)}</b><span class="mut sm">${E(c.note)}${c.status === "verwacht" ? " Nog niet bevestigd." : ""}</span></div><button class="sw" role="switch" data-volg="${E(c.id)}" aria-checked="${!!S.volg[c.id]}" aria-label="Volg ${E(c.title)}"><i></i></button></article>`).join("") || `<p class="leeg">Niets op de agenda.</p>`}
    <p class="mut sm" style="padding-top:12px;border-top:1px solid var(--hl)">Wat je volgt en een vaste datum heeft, verschijnt op Vandaag.</p></section>
    <section class="sec"><h2>Nu te koop</h2>${l.map(r => `<article class="drop"><div class="t"><b>${E(r.b)} ${E(r.n)}</b><span class="mut sm">${E([r.price, r.abv, r.stock].filter(x => x && x !== "–").join(", "))}</span><div class="kn">${buiten(r.shop.u, "Bekijk bij " + E(r.shop.n))}<button class="knop klein" data-proef="${E(r.b + " " + r.n)}">${S.geproefd.includes(`${r.b} ${r.n}`) ? "Geproefd ✓" : "Geproefd"}</button></div></div></article>`).join("")}
    <div class="kn">${b.nieuw.length > 6 ? `<button class="knop" data-alle>${alle ? "Toon minder" : "Toon meer bieren"}</button>` : ""}<a class="knop" href="../">Open Release Radar</a></div></section></div>`;
  },
  planten() {
    const td = teDoen(), nooit = td.some(x => x.over === null);
    const l = plantLijst().sort((a, b) => (a.over ?? -99) - (b.over ?? -99));
    return `<header class="top"><img src="img/planten.webp" alt="Begonia en Monstera in avondlicht"><div class="kop"><h1>Je planten vandaag</h1><p>${td.length ? meervoud(td.length, "plant", "planten") + " om te controleren" : "Alles gedaan voor vandaag"}</p></div></header><div class="pad">
    ${nooit ? `<section class="hint" style="margin:0 0 16px"><p class="sm mut">Eerste keer? Voel aan de aarde en vul per plant in hoe die is. De app leert zo het ritme van elke plant in jouw huis.</p></section>` : ""}
    ${td.map(({p, over}) => `<article class="drop"><div class="t"><b>${E(p.naam)}</b><span class="mut sm">${E(p.water)}${over < 0 ? ` <span class="amb">${meervoud(-over, "dag", "dagen")} te laat.</span>` : ""}</span><div class="kn"><button class="knop klein" data-plant="${p.id}" data-antw="nat">Nog nat</button><button class="knop klein vol" data-plant="${p.id}" data-antw="droog">Water gegeven</button><button class="knop klein" data-plant="${p.id}" data-antw="kurk">Was kurkdroog</button></div></div></article>`).join("") || `<p class="leeg">Geen enkele plant heeft vandaag iets nodig.</p>`}
    <section class="sec"><h2>Alle planten</h2>${l.map(({p, over}) => `<button class="rij" data-pinfo="${p.id}"><span class="t"><b>${E(p.naam)}</b><span>${over === null ? "Nog niet ingevuld" : over <= 0 ? "Vandaag controleren" : `Controleren over ${meervoud(over, "dag", "dagen")}`}</span></span>${svg("pijl")}</button>`).join("")}</section>
    <section class="sec"><h2>Kalkrijk water</h2><p class="mut">Vang regenwater op en laat het eerst op kamertemperatuur komen. Vooral je gebedsplant, pauwenplant en drakenboom varen er wel bij.</p></section></div>`;
  },
  ons() {
    const d = iso(nu()), r = [...S.reizen].sort((a, b) => (a.van || "9") < (b.van || "9") ? -1 : 1), wil = D.uit.filter(u => (S.ik[u.id] || S.zij[u.id]) && !S.geweest.some(g => g.id === u.id));
    const li = (soort, x, i) => `<li><span>${E(x)}</span><button class="weg" data-weg="${soort}" data-i="${i}" aria-label="Verwijder ${E(x)}">${svg("kruis")}</button></li>`;
    return `<header class="kop"><h1>Van ons</h1><p>Waar we heen gaan en wat we al deden</p></header><div class="pad" style="padding-top:18px">
    ${r.map((x, i) => { const n = x.van ? dagenTussen(nu(), vanIso(x.van)) : null; return `<article class="kaart" style="min-height:${i ? 170 : 230}px"><img src="img/${i % 2 ? "namib" : "heide"}.webp" alt="" style="object-position:50% 52%"><button class="in" data-reis="${S.reizen.indexOf(x)}"><span class="m">${n === null ? "Datum nog open" : n > 0 ? `Nog ${meervoud(n, "dag", "dagen")}` : (x.tot || x.van) >= d ? "Nu bezig" : "Voorbij"}</span><h2>${E(x.naam)}</h2><span>${E(x.nota)}</span></button></article>`; }).join("") || `<p class="leeg">Nog geen reis gepland.</p>`}
    <div class="kn"><button class="knop" data-reis="nieuw">Reis toevoegen</button></div>
    <section class="sec"><h2>Nog te doen</h2>${wil.length ? wil.map(u => `<button class="rij" data-uit="${E(u.id)}"><span class="t"><b>${E(u.naam)}</b><span>${msg(u)}</span></span>${svg("pijl")}</button>`).join("") : `<p class="leeg">Geef hartjes bij Kiezen, dan komen ze hier.</p>`}</section>
    <section class="sec"><h2>Geweest</h2><ul class="lijst">${S.geweest.map((g, i) => li("geweest", g.naam, i)).join("")}</ul><div class="kn"><button class="knop klein" data-voeg="geweest">Plaats toevoegen</button></div></section>
    <section class="sec"><h2>Geproefd</h2><ul class="lijst">${S.geproefd.map((g, i) => li("geproefd", g, i)).join("")}</ul><div class="kn"><button class="knop klein" data-voeg="geproefd">Bier toevoegen</button></div></section>
    <section class="hint"><h3>Ander toestel of beginscherm</h3><p class="mut sm" style="margin-top:4px">Alles staat alleen op dit toestel. Kopieer je gegevens en plak ze op het andere toestel of in de app op je beginscherm.</p><div class="kn"><button class="knop klein" data-export>Kopieer mijn gegevens</button><button class="knop klein" data-plak>Plak een link</button></div></section></div>`;
  }
};
const tabNu = () => TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : "vandaag";
function toon(boven = true) {
  const t = tabNu(), y = scrollY; app.innerHTML = V[t]();
  $("#nav").innerHTML = TABS.map(([id, n, i]) => `<a href="#${id}"${id === t ? ' aria-current="page"' : ""}>${svg(i)}${n}</a>`).join("");
  scrollTo(0, boven ? 0 : y);
  const h = $("#held"); if (h && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const im = $("img", h); h.onpointermove = e => { const r = h.getBoundingClientRect(); im.style.transform = `translate3d(${-10 * ((e.clientX - r.left) / r.width * 2 - 1)}px,${-7 * ((e.clientY - r.top) / r.height * 2 - 1)}px,0)`; }; h.onpointerleave = () => { im.style.transform = ""; };
  }
}
const klaar = () => { bewaar(); toon(false); };
function venster(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
const sluit = `<button class="knop" type="button" data-sluit>Sluiten</button>`;
async function kopieer(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
const basis = () => location.href.split("#")[0];
async function deel(link, titel, tekst) {
  if (navigator.share) { try { await navigator.share({title: titel, text: tekst, url: link}); return; } catch (e) { if (e.name === "AbortError") return; } }
  if (await kopieer(link)) toast("Link gekopieerd"); else venster(`<h2>Kopieer deze link</h2><label>Link<input readonly value="${E(link)}"></label><div class="kn">${sluit}</div>`);
}
function ontvang(l) {
  if (!l) return toast("Dat is geen geldige Goesting-link");
  if (l.soort === "hart") { S.zij = schoon({zij: l.data.ik}).zij; bewaar(); const zij = D.uit.filter(u => S.zij[u.id]), n = zij.filter(u => S.ik[u.id]).length; if (zij.length && !zij.some(u => u.weer === tab)) tab = zij[0].weer; location.hash = "kiezen"; toon(); toast(n ? `${meervoud(n, "uitstap", "uitstappen")} die jullie allebei willen` : "Hartjes ontvangen"); }
  else { S = voegSamen(S, schoon(l.data)); bewaar(); location.hash = "vandaag"; toon(); toast("Je gegevens staan klaar"); }
}
const inhoudUit = u => `<h2>${E(u.naam)}</h2><p>${E(u.tekst)}</p>${u.let ? `<p class="mut sm">${E(u.let)}</p>` : ""}<p class="mut sm">± ${u.min} minuten rijden vanuit Brugge. Controleer de openingsuren voor je vertrekt.</p><div class="kn">${buiten(kaartLink(u.plek), "Route", "knop vol")}${buiten(zoekLink("parking " + u.plek), "Parking", "knop")}${buiten(zoekLink("restaurant " + u.plek), "Eten in de buurt", "knop")}${buiten(u.url, "Website", "knop")}</div><div class="kn"><button class="knop" data-been="${E(u.id)}">We zijn geweest</button>${sluit}</div>`;
function reisVenster(i) {
  const r = i === "nieuw" ? {naam: "", van: "", tot: "", nota: ""} : S.reizen[i];
  venster(`<form data-f="reis" data-i="${i}"><h2>${i === "nieuw" ? "Nieuwe reis" : "Reis aanpassen"}</h2><label>Waarheen<input name="naam" required maxlength="80" value="${E(r.naam)}"></label><label>Vertrek<input name="van" type="date" value="${E(r.van)}"></label><label>Terug<input name="tot" type="date" value="${E(r.tot)}"></label><label>Notitie<input name="nota" maxlength="200" value="${E(r.nota)}"></label><div class="kn"><button class="knop vol">Bewaar</button>${i === "nieuw" ? "" : `<button class="knop" type="button" data-weg="reizen" data-i="${i}">Verwijder</button>`}${sluit}</div></form>`);
}
document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, has = k => k in d;
  if (has("sluit")) dlg.close();
  else if (has("tab")) { tab = d.tab; alle = false; toon(false); }
  else if (has("alle")) { alle = !alle; toon(false); }
  else if (has("herlaad")) { await laadBier(); toon(); }
  else if (has("hart")) { S.ik[d.hart] ? delete S.ik[d.hart] : S.ik[d.hart] = 1; klaar(); $(`[data-hart="${d.hart}"]`)?.focus({preventScroll: true}); }
  else if (has("uit")) { const u = D.uit.find(x => x.id === d.uit); if (u) venster(inhoudUit(u)); }
  else if (has("been")) { const u = D.uit.find(x => x.id === d.been); S.geweest.push({id: u.id, naam: u.naam}); dlg.close(); klaar(); toast("Staat bij Geweest"); }
  else if (has("deel")) { if (!Object.keys(S.ik).length) return toast("Geef eerst een hartje"); await deel(basis() + "#hart=" + pak({ik: S.ik}), "Goesting", "Waar heb jij goesting in? Dit zijn mijn hartjes:"); }
  else if (has("plak")) venster(`<form data-f="plak"><h2>Plak de link</h2><p class="mut">Houd het bericht in WhatsApp ingedrukt, kopieer het en plak het hier.</p><label>Link<input name="link" required autocomplete="off"></label><div class="kn"><button class="knop vol">Openen</button>${sluit}</div></form>`);
  else if (has("export")) { const l = basis() + "#start=" + pak(S); if (await kopieer(l)) toast("Gekopieerd. Plak het op je andere toestel."); else await deel(l, "Goesting", "Mijn gegevens"); }
  else if (has("volg")) { S.volg[d.volg] ? delete S.volg[d.volg] : S.volg[d.volg] = 1; klaar(); }
  else if (has("proef")) { const i = S.geproefd.indexOf(d.proef); i < 0 ? S.geproefd.unshift(d.proef) : S.geproefd.splice(i, 1); klaar(); }
  else if (has("plant")) { const p = D.plant.find(x => x.id === d.plant); S.planten[p.id] = plantAntwoord(p, S.planten[p.id], d.antw, nu()); klaar(); toast(`${p.naam}: opnieuw over ${meervoud(plantOver(p, S.planten[p.id], nu()), "dag", "dagen")}`); }
  else if (has("pinfo")) { const p = D.plant.find(x => x.id === d.pinfo), m = nu().getMonth(); venster(`<h2>${E(p.naam)}</h2><p>${E(p.water)}</p><p>${E(p.tip)}</p><p class="mut">${m >= 3 && m <= 8 ? `Mest: halve dosis, om de ${Math.round(p.mest / 7)} weken.` : "Nu geen mest. Weer vanaf april."}</p><div class="kn"><button class="knop vol" data-plant="${p.id}" data-antw="droog" data-dicht>Water gegeven</button>${sluit}</div>`); }
  else if (has("reis")) reisVenster(d.reis === "nieuw" ? "nieuw" : +d.reis);
  else if (has("voeg")) venster(`<form data-f="voeg" data-s="${d.voeg}"><h2>${d.voeg === "geweest" ? "Waar waren jullie?" : "Welk bier proefde je?"}</h2><label>Naam<input name="naam" required maxlength="100" autocomplete="off"></label><div class="kn"><button class="knop vol">Voeg toe</button>${sluit}</div></form>`);
  else if (has("weg")) { S[d.weg].splice(+d.i, 1); if (dlg.open) dlg.close(); klaar(); }
  if (has("dicht")) dlg.close();
});
dlg.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f));
  if (f.dataset.f === "plak") { const l = leesLink(v.link); if (!l) return toast("Dat is geen geldige Goesting-link"); dlg.close(); return ontvang(l); }
  if (f.dataset.f === "reis") { if (v.van && v.tot && v.tot < v.van) return toast("De terugreis ligt voor het vertrek"); const r = {naam: v.naam.trim(), van: v.van, tot: v.tot, nota: v.nota.trim()}; if (!r.naam) return; f.dataset.i === "nieuw" ? S.reizen.push(r) : S.reizen[+f.dataset.i] = r; }
  if (f.dataset.f === "voeg") { const n = v.naam.trim(); if (!n) return; f.dataset.s === "geweest" ? S.geweest.unshift({naam: n}) : S.geproefd.unshift(n); }
  dlg.close(); klaar();
});
function route() { const l = /#(hart|start)=/.test(location.href) ? leesLink(location.href) : null; if (/#(hart|start)=/.test(location.href)) { history.replaceState(null, "", basis()); ontvang(l); if (!l) toon(); } else { alle = false; toon(); } }
const json = u => fetch(u, {cache: "no-cache"}).then(r => { if (!r.ok) throw r.status; return r.json(); });
async function laadBier() { try { D.bier = await json("../data/releases.json"); } catch { D.bier = null; } }
(async () => {
  try { [D.uit, D.weet, D.plant] = await Promise.all([json("data/uitstappen.json").then(x => x.uitstappen), json("data/weetjes.json"), json("data/planten.json")]); }
  catch { app.innerHTML = `<p class="laad">Goesting kan nu niet laden. Controleer je internet en open de app opnieuw.</p>`; return; }
  await laadBier(); route(); addEventListener("hashchange", route); haalWeer();
  let dag = iso(nu()); document.addEventListener("visibilitychange", async () => { if (!document.hidden && iso(nu()) !== dag) { dag = iso(nu()); await laadBier(); toon(); haalWeer(); } });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();

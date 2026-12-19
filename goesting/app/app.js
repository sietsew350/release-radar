import {iso, vanIso, isDatum, plusDagen, dagenTussen, dagNr, opDag, weetjeVan, extraWeetje, open, kies, einde, voorbij, bezigMet, planVan, interval, over, giet, mestNodig, mesttijd, vanGoogle, hartLink, leesHart} from "./logica.js";
document.head.append(Object.assign(document.createElement("link"), {rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600&family=Instrument+Sans:wght@400;500;600&display=swap"}));
const $ = (s, e = document) => e.querySelector(s), app = $("#app"), dlg = $("#dlg"), nav = $("#nav"), TE = $("#toast");
const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nu = () => new Date(), van = () => iso(nu()), nid = () => "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const LOK = window.goestingLokaal; // enkel in de losse app op GitHub
const SOORTEN = ["uitstappen", "planten", "reizen", "lijst", "agenda", "weetjes", "inhoud"];
const D = Object.fromEntries(SOORTEN.map(s => [s, []])), binnen = new Set();
let db, sample, mcp, tab = "droog", alle = false, extra = 0, eigenId = "", zoekt = false, haalt = "", stad = "Alle", concertFout = "", googleFout = "", volgorde = null;
const geprobeerd = {}, gedaan = new Map();
const I = {koffie: '<path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 11h2a2 2 0 0 1 0 5h-2M8 3v3M12 3v3"/>', hart: '<path d="M12 20s-7-4.600-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.400-7 10-7 10z"/>', klok: '<path d="M5 6h14v14H5zM5 10h14M9 3v5M15 3v5"/>', plant: '<path d="M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 8-8 7zM12 15c0-3-2.500-5-7-5 0 4 2.500 6 7 5z"/>', reis: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.500"/>', pijl: '<path d="m9 5 7 7-7 7"/>', kruis: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', vink: '<path d="m5 12.500 5 5 9-10"/>'};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const TABS = [["vandaag", "Vandaag", "koffie"], ["kiezen", "Kiezen", "hart"], ["agenda", "Agenda", "klok"], ["planten", "Planten", "plant"], ["reizen", "Reizen", "reis"]];
const NODIG = {vandaag: ["inhoud"], kiezen: ["uitstappen", "lijst"], agenda: ["agenda", "reizen", "uitstappen", "inhoud"], planten: ["planten", "reizen", "inhoud"], reizen: ["reizen"]};
const BEELD = [["vaart", "Vaart en molen"], ["zwin", "Duin en water"], ["heuvel", "Heuvels"], ["gent", "Stad bij avond"], ["vlas", "Bloemenveld"], ["zee", "Zee"], ["heide", "Trein en heide"], ["namib", "Woestijn"]];
const GROOT = ["heide", "gent", "vaart", "zee", "zwin", "vlas"];
const beeld = b => BEELD.some(x => x[0] === b) ? b : "vaart", is = s => binnen.has(s);
const dagT = (d, o = {weekday: "long", day: "numeric", month: "long"}) => new Intl.DateTimeFormat("nl-BE", o).format(d);
const mv = (n, e, m) => `${n} ${n === 1 ? e : m}`, hoofd = s => s.charAt(0).toUpperCase() + s.slice(1), naamKort = p => (p.naam || "Plant").split(" (")[0];
const kort = s => { const d = vanIso(s), n = dagenTussen(nu(), d); return n === 0 ? "Vandaag" : n === 1 ? "Morgen" : dagT(d, {weekday: n < 7 ? "short" : undefined, day: "numeric", month: "short", year: d.getFullYear() === nu().getFullYear() || n < 200 ? undefined : "numeric"}); };
const kort2 = s => isDatum(s) ? dagT(vanIso(s), {weekday: "short", day: "numeric", month: "short"}) : "";
const uurT = u => u ? `${u.replace(":", ".")} uur` : "";
const maps = (soort, q) => `https://www.google.com/maps/${soort === "route" ? "dir/?api=1&travelmode=driving&destination=" : "search/?api=1&query="}${encodeURIComponent(q)}`;
const uitl = (u, t, k = "knop klein") => /^https:\/\//.test(u || "") ? `<a class="${k}" href="${E(u)}" target="_blank" rel="noopener">${t}</a>` : "";
const vind = (s, id) => D[s].find(x => x.id === id), inhoud = id => vind("inhoud", id) || {};
const weekend = () => { const d = nu(), w = d.getDay(); return w === 0 || w === 6 ? d : plusDagen(d, 6 - w); };
const zonderId = ({id, ...r}) => r;

// Korte melding, met "Ongedaan maken" waar dat kan. Als popover ligt ze ook boven een open venster.
let tt, terug = null;
function toast(t, herstel) {
  terug = herstel || null; TE.innerHTML = `<span>${E(t)}</span>${herstel ? "<button data-terug>Ongedaan maken</button>" : ""}`;
  try { if (TE.matches(":popover-open")) TE.hidePopover(); TE.showPopover(); } catch {}
  TE.classList.toggle("boven", dlg.open); TE.classList.add("aan"); clearTimeout(tt);
  tt = setTimeout(() => { TE.classList.remove("aan"); terug = null; try { TE.hidePopover(); } catch {} }, herstel ? 6000 : 2800);
}

// Opslaan: meteen tonen, en terugdraaien als het niet lukt. Een nieuwere keuze wint van de echo van een oudere.
const lok = new Map(), rij1 = new Map();
async function zet(soort, id, velden, nieuw) {
  const oud = vind(soort, id), v = Object.fromEntries(Object.entries(velden).filter(([, x]) => x !== undefined)), pad = `${soort}/${id}`;
  const l = lok.get(pad) || {n: 0, v: {}}; l.n++; Object.assign(l.v, v); lok.set(pad, l);
  D[soort] = oud ? D[soort].map(x => x.id === id ? {...(nieuw ? {} : x), ...v, id} : x) : [...D[soort], {...v, id}]; toon(false);
  const taak = (rij1.get(pad) || Promise.resolve()).catch(() => {}).then(() => nieuw ? db.doc(pad).set(v) : db.doc(pad).update(v)); rij1.set(pad, taak);
  try { await taak; return true; }
  catch { D[soort] = oud ? D[soort].map(x => x.id === id ? oud : x) : D[soort].filter(x => x.id !== id); toon(false); toast("Bewaren lukte niet. Probeer opnieuw."); return false; }
  finally { if (!--l.n) lok.delete(pad); if (rij1.get(pad) === taak) rij1.delete(pad); }
}
async function wis(soort, id) { const oud = D[soort]; D[soort] = oud.filter(x => x.id !== id); toon(false); try { await db.doc(`${soort}/${id}`).delete(); return true; } catch { D[soort] = oud; toon(false); toast("Verwijderen lukte niet."); return false; } }
const wisMetTerug = async (soort, x, t) => { if (await wis(soort, x.id)) toast(t, () => zet(soort, x.id, zonderId(x), true)); };

const msg = u => u.ik && u.zij ? "jullie willen dit allebei" : u.ik ? "jij wil dit" : u.zij ? "zij wil dit" : "";
const plantLijst = () => D.planten.map(p => ({...p, naam: p.naam || "Plant", over: over(p, nu())})).sort((a, b) => a.over - b.over || a.naam.localeCompare(b.naam));
const reizen = () => [...D.reizen].sort((a, b) => (a.van || "9") < (b.van || "9") ? -1 : 1);
const reisNu = () => reizen().find(r => bezigMet(r, nu())), volgendeReis = () => reizen().find(r => !voorbij(r, nu()) && isDatum(r.van) && r.van > van());
const opReis = s => D.reizen.find(r => !r.geweest && isDatum(r.van) && isDatum(r.tot) && s >= r.van && s <= r.tot);
const rij = (attr, img, t, s, k = "button") => `<${k} class="rij" ${attr}>${img ? `<img src="img/${img}.webp" alt="" loading="lazy">` : ""}<span class="t"><b>${E(t)}</b>${s ? `<span>${E(s)}</span>` : ""}</span>${svg("pijl")}</${k}>`;
const dRij = (attr, d, t, s, k = "button") => `<${k} class="rij" ${attr}><span class="d">${E(d)}</span><span class="t"><b>${E(t)}</b>${s ? `<span>${E(s)}</span>` : ""}</span>${svg("pijl")}</${k}>`;
// Foto van een plant: verkleind op het toestel en in je eigen databank bewaard. Kost geen Claude-tegoed.
const fotoVan = p => /^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(p.foto || "") ? p.foto : "";
const pfoto = p => fotoVan(p) ? `<img class="pf" src="${fotoVan(p)}" alt="">` : `<span class="pf leegf">${svg("plant")}</span>`;
const plantRij = (p, sub) => `<button class="rij" data-plant="${E(p.id)}">${pfoto(p)}<span class="t"><b>${E(p.naam)}</b>${p.herken && !fotoVan(p) ? `<span class="her">${E(p.herken)}</span>` : ""}<span>${E(sub)}</span></span>${svg("pijl")}</button>`;
async function verklein(f) {
  const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const k = Math.min(1, 480 / Math.min(i.naturalWidth, i.naturalHeight)), w = Math.round(i.naturalWidth * k), h = Math.round(i.naturalHeight * k), z = Math.min(w, h, 480), c = document.createElement("canvas"); c.width = c.height = z; c.getContext("2d").drawImage(i, (z - w) / 2, (z - h) / 2, w, h); return c.toDataURL("image/jpeg", .72); } finally { URL.revokeObjectURL(u); }
}
const plus = (s, t = "Toevoegen", l = t) => `<button class="plus" data-nieuw="${s}" aria-label="${E(l)}">+ ${t}</button>`;

// Alles wat eraan komt: Google Agenda, eigen data, vertrek op reis, en het einde van een expo waar een hartje op staat.
function komend() {
  const t = van(), g = iso(plusDagen(nu(), 60)), r = D.reizen.filter(x => !x.geweest && isDatum(x.van));
  return [
    ...(inhoud("google").lijst || []).filter(a => (a.tot || a.datum) >= t && !r.some(x => x.van === a.datum && x.tot === a.tot)).map(a => ({sort: a.datum < t ? t : a.datum, uur: a.uur, titel: a.titel, nota: [a.tot ? `tot ${kort2(a.tot)}` : "", a.plek].filter(Boolean).join(", "), href: a.url, plan: 1})),
    ...D.agenda.filter(a => isDatum(a.datum) && a.datum >= t).map(a => ({sort: a.datum, uur: a.uur || "", titel: a.titel, nota: a.nota, eigen: a.id, plan: 1})),
    ...r.filter(x => x.van >= t && x.van <= g).map(x => ({sort: x.van, uur: "", titel: x.naam, nota: `Vertrek${isDatum(x.tot) ? `, terug op ${kort2(x.tot)}` : ""}`, reis: x.id})),
    ...D.uitstappen.filter(u => (u.ik || u.zij) && open(u, nu()) && isDatum(u.tot) && u.tot <= g).map(u => ({sort: u.tot, uur: "", titel: u.naam, nota: "Laatste dag, en er staat een hartje op", uit: u.id}))
  ].sort((a, b) => (a.sort + (a.uur || "00")) < (b.sort + (b.uur || "00")) ? -1 : 1);
}
const attrVan = a => a.href ? [`href="${E(a.href)}" target="_blank" rel="noopener"`, "a"] : a.reis ? [`data-reis="${E(a.reis)}"`] : a.uit ? [`data-uit="${E(a.uit)}"`] : a.eigen ? [`data-wijzig="agenda" data-id="${E(a.eigen)}"`] : ['href="#agenda"', "a"];

// Koppelingen. Ze gebruiken geen Claude-tegoed: Concertje hoogstens één keer per dag, Google Agenda hoogstens één keer per uur.
const lees = (r, ok) => { let p = r?.payload; if (typeof p === "string") try { p = JSON.parse(p); } catch {} if (ok(p)) return p; for (const b of r?.result?.content || []) try { const q = JSON.parse(b.text); if (ok(q)) return q; } catch {} throw {code: "vorm"}; };
const roep = (...a) => Promise.race([mcp.callTool(...a), new Promise((_, n) => setTimeout(() => n({code: "te_laat"}), 30000))]);
const nietGekoppeld = e => ["server_not_connected", "not_granted", "server_unavailable"].includes(e?.code);
const STEDEN = ["Brugge", "Gent", "Oostende", "Kortrijk"];
async function concerten(opnieuw) {
  const c = inhoud("concerten"); if (!mcp || haalt || !is("inhoud") || (!opnieuw && (c.op === van() || geprobeerd.c === van()))) return;
  haalt = "concerten"; geprobeerd.c = van(); concertFout = ""; toon(false);
  try {
    const vraag = offset => roep("Concertje", "concertje_search_concerts", {cities: STEDEN, country: "BE", dateFrom: van(), dateTo: iso(plusDagen(nu(), 60)), limit: 50, offset}).then(r => lees(r, p => Array.isArray(p?.data)));
    const p = await vraag(0), rest = p.pagination?.total > 50 ? (await vraag(50)).data : [];
    const lijst = [...p.data, ...rest].map(x => ({id: String(x.id), t: String(x.title || ""), d: String(x.date || "").slice(0, 10), z: String(x.venue?.name || ""), s: String(x.venue?.city || ""), p: x.price ?? null, vol: x.ticketStatus === "sold_out", u: String(x.url || ""), g: [...new Set((x.artists || []).flatMap(a => a.genres || []))].slice(0, 2).join(", "), uur: /^\d\d:\d\d$/.test(x.timing?.start || "") ? x.timing.start : ""})).filter(x => isDatum(x.d)).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    haalt = ""; await zet("inhoud", "concerten", {op: van(), lijst}, true);
  } catch (e) { haalt = ""; concertFout = nietGekoppeld(e) ? "Koppel Concertje in de instellingen van Claude om hier concerten te zien." : "De concerten laden even niet. Probeer het straks opnieuw."; toon(false); }
}
async function google(opnieuw) {
  const c = inhoud("google"); if (!mcp || geprobeerd.bezig || !is("inhoud") || (!opnieuw && Date.now() - Math.max(c.op || 0, geprobeerd.g || 0) < 36e5)) return;
  geprobeerd.bezig = true; geprobeerd.g = Date.now();
  try {
    const p = lees(await roep("Google Calendar", "list_events", {startTime: `${van()}T00:00:00`, endTime: `${iso(plusDagen(nu(), 120))}T00:00:00`, orderBy: "startTime", pageSize: 100}), p => Array.isArray(p?.events));
    googleFout = ""; await zet("inhoud", "google", {op: Date.now(), lijst: vanGoogle(p.events)}, true);
  } catch (e) { googleFout = nietGekoppeld(e) ? "Koppel Google Agenda in de instellingen van Claude om hier je afspraken te zien." : c.op ? "" : "Je Google Agenda laadt even niet."; toon(false); }
  geprobeerd.bezig = false;
}
// Alleen op jouw klik: Claude zoekt op het web naar nieuwe uitstappen. Dit is de enige plek die tegoed gebruikt.
async function zoekUitstappen() {
  if (zoekt) return;
  if (LOK) { zoekt = true; toon(false); let n = -1; try { n = await LOK.nieuw(); } catch {} zoekt = false; alle = false; toon(n > 0); return toast(n > 0 ? `${mv(n, "nieuwe uitstap", "nieuwe uitstappen")} toegevoegd` : n ? "Dat lukt niet zonder internet" : "Je hebt ze allemaal al. Vraag Claude om nieuwe toe te voegen."); }
  if (!sample) return toast("Zoeken kan alleen in de Claude-app"); zoekt = true; toon(false);
  try {
    if (!(await sample.limits()).webSearch) throw {code: "geen_web"};
    const goed = D.uitstappen.filter(u => u.ik || u.zij || u.geweest).map(u => u.naam).slice(0, 12);
    const n = await sample.json(`Zoek 4 nieuwe daguitstappen voor een koppel uit Brugge. Vandaag is het ${van()}. Hoogstens 60 minuten rijden vanuit Brugge, samen rond 150 euro met eten erbij. Ze houden van natuur, wandelen met koffie erna, kleine dorpen, expo's, musea, lekker eten, fotografie en bijzondere plekken. Geen concerten en geen brouwerijen. Twee voor droog weer, twee voor regen. Controleer op het web dat elke plek bestaat en nu open is.${goed.length ? ` Dit vonden ze leuk: ${goed.join(", ")}.` : ""} Stel deze niet opnieuw voor: ${D.uitstappen.map(u => u.naam).join(", ")}. Antwoord in het Nederlands zoals in Vlaanderen. Geef alleen JSON. Vorm: [{"naam": "korte naam", "tekst": "één zin van hoogstens 90 tekens", "weer": "droog of nat", "min": rijtijd in minuten, "plek": "adres of plaats", "url": "https-adres van de officiële site", "tot": "JJJJ-MM-DD of leeg", "let": "openingsdagen, prijs of reservatie, hoogstens 110 tekens, of leeg", "img": "vaart, zwin, heuvel, gent, vlas of zee, wat het best past"}]`, {webSearch: true, modelTier: "quick"});
    const had = new Set(D.uitstappen.map(u => u.naam.trim().toLowerCase())), l = (Array.isArray(n) ? n : []).filter(x => { const k = typeof x?.naam === "string" && x.naam.trim().toLowerCase(); return k && !had.has(k) && had.add(k); }).slice(0, 6);
    zoekt = false; if (!l.length) { toon(false); return toast("Niets nieuws gevonden"); }
    const ok = (await Promise.all(l.map(x => zet("uitstappen", nid(), {naam: x.naam.trim().slice(0, 80), tekst: String(x.tekst || "").slice(0, 160), weer: x.weer === "nat" ? "nat" : "droog", min: Math.min(120, Math.max(5, +x.min || 45)), plek: String(x.plek || x.naam).slice(0, 160), url: /^https:\/\//.test(x.url || "") ? x.url : "", tot: isDatum(x.tot) ? x.tot : "", let: String(x.let || "").slice(0, 160), img: beeld(x.img), nieuw: van(), gezocht: true, ik: false, zij: false}, true)))).filter(Boolean).length;
    alle = false; toon(tabNu() === "kiezen"); if (ok) toast(`${mv(ok, "nieuwe uitstap", "nieuwe uitstappen")} gevonden`);
  } catch (e) { zoekt = false; toon(false); toast(e?.code === "geen_web" ? "Zoeken op het web kan hier niet" : e?.code === "not_granted" ? "Je gaf de app geen toestemming om Claude te gebruiken" : e?.code === "rate_limited" ? "Even te veel gevraagd. Probeer straks opnieuw." : "Zoeken lukte niet. Probeer opnieuw."); }
}

const kaart = u => `<article class="kaart"><img src="img/${beeld(u.img)}.webp" alt="" loading="lazy" decoding="async"><button class="in" data-uit="${E(u.id)}"><h2>${E(u.naam)}</h2><span>${E(u.tekst)}</span><span>${u.nieuw && dagenTussen(vanIso(u.nieuw), nu()) < 14 ? '<em>Nieuw, </em>' : ""}± ${E(u.min)} min rijden${msg(u) ? `, <em>${msg(u)}</em>` : ""}</span></button><button class="hart" data-hart="${E(u.id)}" aria-pressed="${!!u.ik}" aria-label="Hartje voor ${E(u.naam)}">${svg("hart")}</button></article>`;
function ideeen() {
  const sl = `${tab}|${van()}`, l = D.uitstappen.filter(u => !(u.gezocht && u.nieuw === van()));
  if (volgorde?.sl !== sl) volgorde = {sl, ids: kies(l, tab, weekend()).map(u => u.id)};
  const uit = volgorde.ids.map(id => l.find(u => u.id === id)).filter(u => u && open(u, nu()));
  if (uit.length < 3) for (const u of kies(l.filter(x => !uit.includes(x)), tab, weekend())) if (uit.length < 3) { uit.push(u); volgorde.ids.push(u.id); }
  return uit;
}
const V = {
  vandaag() {
    const d = nu(), vast = inhoud("weetjes").lijst || [], mijn = eigenId && vind("weetjes", eigenId), w = mijn || (extra && vast.length ? extraWeetje(vast, d, extra) : weetjeVan(vast, D.weetjes, d));
    const r = is("reizen") && reisNu(), v = is("reizen") && volgendeReis(), n = v ? dagenTussen(d, vanIso(v.van)) : 999, morgen = plusDagen(d, 1), klaar = is("agenda") && is("reizen") && is("uitstappen");
    const foto = r ? (GROOT.includes(r.img) ? r.img : "heide") : opDag(GROOT, dagNr(d)), rijen = [];
    if (r) {
      rijen.push(rij(`data-reis="${E(r.id)}"`, beeld(r.img), r.naam, planVan(r, d) || (isDatum(r.tot) ? `Nog tot ${kort2(r.tot)}` : "Geniet ervan")));
      for (const x of (r.boekingen || []).filter(x => x.van === van()).slice(0, 2)) rijen.push(rij(`data-reis="${E(r.id)}"`, "", x.naam, x.uren));
    } else if (n <= 60) rijen.push(rij(`data-reis="${E(v.id)}"`, beeld(v.img), v.naam, n === 1 ? `Morgen. ${planVan(v, morgen)}` : `Nog ${n} dagen`));
    if (klaar) for (const a of komend().filter(a => a.plan && a.sort <= iso(plusDagen(d, 6)) && !(r && a.sort > r.tot)).slice(0, 2)) { const [x, k] = attrVan(a); rijen.push(dRij(x, kort(a.sort), a.titel, [uurT(a.uur), a.nota].filter(Boolean).join(", "), k)); }
    const pl = is("planten") && !(r && r.tot !== van()) ? plantLijst().filter(p => p.over <= 0) : [];
    if (pl.length) rijen.push(rij('href="#planten"', "planten-s", `${mv(pl.length, "plant", "planten")} om na te kijken`, r ? "Als je thuis bent" : pl.map(naamKort).slice(0, 3).join(", ") + (pl.length > 3 ? " en meer" : ""), "a"));
    return `<div class="held" id="held"><img src="img/${foto}-g.webp" alt="" fetchpriority="high"><div class="merk"><b>Goesting</b><span class="sm">${E(dagT(d))}</span></div></div>
    <section class="weet">${w ? `<p class="amb">${mijn || D.weetjes.includes(w) ? "Jouw weetje" : extra ? "Nog een weetje" : "Weetje van de dag"}</p><h1>${E(w.k || w.w)}</h1><p class="u">${E(w.u)}</p>` : ""}<div class="kn"><button class="link" data-weetje>Nog een weetje</button>${D.weetjes.includes(w) ? `<button class="link" data-wijzig="weetjes" data-id="${E(w.id)}">Aanpassen</button>` : `<button class="link" data-nieuw="weetjes">Zelf een weetje toevoegen</button>`}</div></section>
    <div class="pad">${rijen.join("")}</div>`;
  },
  kiezen() {
    const t = van(), vers = D.uitstappen.filter(u => u.gezocht && u.nieuw === t && open(u, nu())), l = alle ? D.uitstappen.filter(u => u.weer === tab && open(u, nu()) && !vers.includes(u)).sort((a, b) => a.min - b.min) : ideeen();
    const harten = D.uitstappen.filter(u => u.ik && open(u, nu())), wil = D.uitstappen.filter(u => (u.ik || u.zij) && open(u, nu()) && !l.includes(u) && !vers.includes(u)), todo = D.lijst.filter(x => x.soort === "todo"), al = D.lijst.filter(x => x.soort === "geweest").sort((a, b) => (b.op || "") < (a.op || "") ? -1 : 1);
    const vaste = harten.filter(u => u.vast).map(u => u.id), bericht = `Waar heb jij goesting in? Dit zijn mijn hartjes: ${harten.map(u => u.naam).join(", ")}.${vaste.length ? " Kies hier mee: " + hartLink(vaste) : ""}`;
    return `<header class="kop"><h1>Waar hebben jullie goesting in?</h1><p>Hoogstens ongeveer een uur rijden</p></header><div class="pad">
    <div class="tabs" role="group" aria-label="Weer"><button data-tab="droog" aria-pressed="${tab === "droog"}">Als het droog is</button><button data-tab="nat" aria-pressed="${tab === "nat"}">Als het regent</button></div>
    ${vers.length ? `<h2 class="th">Net gevonden</h2>${vers.map(kaart).join("")}<h2 class="th">Meer ideeën</h2>` : ""}${l.map(kaart).join("") || `<p class="leeg">Geen ideeën meer in deze lijst.</p>`}
    <div class="kn"><button class="knop" data-alle>${alle ? "Toon alleen de ideeën van deze week" : "Toon alle uitstappen"}</button><button class="knop" data-nieuw="uitstappen">Eigen uitstap</button></div>
    <section class="hint"><h3>Nieuwe ideeën nodig?</h3><p class="mut sm">${LOK ? "Haal de nieuwste uitstappen op. Dit kost geen Claude-tegoed." : "Claude zoekt vier nieuwe uitstappen op het web. Dit gebruikt een beetje van je Claude-tegoed."}</p><div class="kn"><button class="knop vol" data-zoek ${zoekt ? "disabled" : ""}>${zoekt ? LOK ? "Ophalen…" : "Aan het zoeken, dit kan een minuut duren…" : "Zoek nieuwe uitstappen"}</button></div></section>
    <section class="hint"><h3>Samen kiezen</h3><p class="mut sm">${harten.length ? "Stuur je hartjes door, of open een uitstap en duid aan dat zij ook wil." : "Geef eerst een hartje, dan kan je ze doorsturen."}</p><div class="kn">${harten.length ? uitl("https://wa.me/?text=" + encodeURIComponent(bericht), `Stuur ${mv(harten.length, "hartje", "hartjes")}`) : ""}<button class="knop klein" data-plak>Ik kreeg haar hartjes</button></div></section>
    <section class="sec"><div class="rr"><h2>Nog te doen</h2>${plus("lijst:todo", "Toevoegen", "Iets toevoegen aan Nog te doen")}</div>${wil.map(u => rij(`data-uit="${E(u.id)}"`, beeld(u.img), u.naam, hoofd(msg(u)))).join("")}${todo.map(x => `<div class="vinkrij"><button class="vink" data-af="${E(x.id)}" aria-label="Gedaan: ${E(x.naam)}"></button>${rij(`data-wijzig="lijst" data-id="${E(x.id)}"`, "", x.naam, x.nota)}</div>`).join("")}${wil.length || todo.length ? "" : `<p class="leeg">Noteer hier wat jullie ooit nog willen doen.</p>`}</section>
    <details class="sec"><summary>Waar we al waren${al.length ? ` (${al.length})` : ""}</summary>${al.map(x => rij(`data-wijzig="lijst" data-id="${E(x.id)}"`, "", x.naam, [x.score ? `${x.score} op 5` : "", x.nota].filter(Boolean).join(", "))).join("") || `<p>Tik bij een uitstap op "We zijn geweest" en ze komt hier.</p>`}<div class="kn">${plus("lijst:geweest", "Toevoegen", "Een plek toevoegen waar jullie al waren")}</div></details></div>`;
  },
  agenda() {
    const t = van(), ag = komend(), r = reisNu(), c = inhoud("concerten"), l = (c.lijst || []).filter(x => x.d >= t && !opReis(x.d) && (stad === "Alle" || x.s === stad)), mijn = new Map(D.agenda.map(a => [a.url, a.id])), oud = D.agenda.filter(a => a.datum < t).sort((a, b) => a.datum < b.datum ? 1 : -1);
    return `<header class="top"><img src="img/zee.webp" alt=""><div class="kop"><h1>Op de agenda</h1><p>${LOK ? "Jullie plannen en wat eraan komt" : "Jullie plannen en concerten in de buurt"}</p></div></header><div class="pad">
    <section><div class="rr"><h2>Binnenkort</h2>${plus("agenda", "Toevoegen", "Een datum toevoegen")}</div>${r ? dRij(`data-reis="${E(r.id)}"`, "Nu", r.naam, isDatum(r.tot) ? `Terug op ${kort2(r.tot)}` : "Op reis") : ""}${ag.slice(0, 8).map(a => { const [x, k] = attrVan(a); return dRij(x, kort(a.sort), a.titel, [uurT(a.uur), a.nota].filter(Boolean).join(", "), k); }).join("") || (r ? "" : `<p class="leeg">Nog niets gepland.</p>`)}
    ${ag.length > 8 ? `<details><summary>Later (${ag.length - 8})</summary>${ag.slice(8).map(a => { const [x, k] = attrVan(a); return dRij(x, kort(a.sort), a.titel, [uurT(a.uur), a.nota].filter(Boolean).join(", "), k); }).join("")}</details>` : ""}${oud.length ? `<details><summary>Voorbij (${oud.length})</summary>${oud.map(a => dRij(`data-wijzig="agenda" data-id="${E(a.id)}"`, kort(a.datum), a.titel, a.nota)).join("")}</details>` : ""}${googleFout ? `<p class="mut sm" style="margin-top:10px">${googleFout}</p>` : ""}</section>
    ${LOK ? `<section class="sec"><h2>Concerten in de buurt</h2><p class="mut sm">Zie je iets leuks? Voeg het hierboven toe, dan zie je het ook op Vandaag.</p><div class="kn">${uitl("https://concertje.be/", "Open Concertje", "knop")}${uitl("https://calendar.google.com/", "Open Google Agenda", "knop")}</div></section>` : `<section class="sec"><h2>Concerten in de buurt</h2><div class="stad" role="group" aria-label="Stad">${["Alle", ...STEDEN].map(s => `<button data-stad="${s}" aria-pressed="${stad === s}">${s}</button>`).join("")}</div>
    ${l.slice(0, alle ? 100 : 8).map(x => { const in1 = mijn.has(x.u), s = [x.uur && uurT(x.uur), `${x.z}, ${x.s}`, x.g, x.vol ? "" : x.p != null ? `€${x.p}` : ""].filter(Boolean).join(", "), t2 = `<span class="d">${E(kort(x.d))}</span><span class="t"><b>${E(x.t)}</b><span>${E(s)}${x.vol ? ' <i class="rood">Uitverkocht.</i>' : ""}</span></span>`; return `<div class="crij">${/^https:\/\//.test(x.u) ? `<a class="rij" href="${E(x.u)}" target="_blank" rel="noopener">${t2}</a>` : `<div class="rij">${t2}</div>`}<button class="rond" data-noteer="${E(x.id)}" aria-pressed="${in1}" aria-label="In mijn agenda: ${E(x.t)}">${svg(in1 ? "vink" : "plus")}</button></div>`; }).join("") || `<p class="leeg">${haalt ? "Concerten ophalen…" : concertFout || (mcp ? "Geen concerten gevonden." : "Concerten zie je alleen in de Claude-app.")}</p>`}
    <div class="kn">${l.length > 8 ? `<button class="knop" data-alle>${alle ? "Toon minder" : `Toon alle ${l.length}`}</button>` : ""}<button class="knop" data-ververs>Ververs</button></div><p class="mut sm" style="margin-top:10px">Concerten van Concertje, voor de komende twee maanden. Dagen waarop jullie op reis zijn, vallen weg.</p></section>`}</div>`;
  },
  planten() {
    const d = nu(), l = plantLijst(), td = l.filter(p => p.over <= 0 || gedaan.has(p.id)).sort((a, b) => a.naam.localeCompare(b.naam)), doen = td.filter(p => !gedaan.has(p.id)), later = l.filter(p => !td.includes(p)), r = volgendeReis(), tot = r ? dagenTussen(d, vanIso(r.van)) : 99, weg = reisNu();
    const vertrek = tot <= 5 ? l.filter(p => p.over <= dagenTussen(d, vanIso(einde(r)))) : [];
    return `<header class="top"><img src="img/planten.webp" alt=""><div class="kop"><h1>Je planten</h1><p>${weg ? "Jullie zijn op reis. Kijk ze na als je thuis bent." : doen.length ? `${mv(doen.length, "plant", "planten")} om na te kijken. Voel eerst de aarde.` : "Vandaag hoef je niets na te kijken."}</p></div></header><div class="pad">
    ${vertrek.length && !weg ? `<section class="hint" style="margin:0 0 16px"><h3>${tot === 1 ? "Morgen" : kort2(r.van)} vertrekken jullie</h3><p class="mut sm">Kijk vlak voor je vertrekt ${vertrek.length === l.length ? "alle planten" : mv(vertrek.length, "plant", "planten")} na: ${E(vertrek.map(naamKort).join(", "))}.</p></section>` : ""}
    ${td.map(p => { if (gedaan.has(p.id)) return `<article class="drop"><div class="t"><b>${E(p.naam)}</b><span class="mut sm">${E(gedaan.get(p.id).t)}</span></div><button class="knop klein" data-plantterug="${E(p.id)}" aria-label="Ongedaan maken: ${E(p.naam)}">Ongedaan</button></article>`; const n = E(p.naam);
      return `<article class="drop pl"><div class="t"><button class="naam" data-plant="${E(p.id)}">${pfoto(p)}<span><b>${n}</b>${p.herken ? `<span class="her">${E(p.herken)}</span>` : ""}</span></button><span class="mut sm">${E([p.plek, p.water].filter(Boolean).join(". "))}${p.over < -2 && !p.gok && !weg ? ` Al ${-p.over} dagen aan de beurt.` : ""}</span><div class="kn"><button class="knop klein vol" data-giet="ok" data-id="${E(p.id)}" aria-label="Water gegeven: ${n}">Water gegeven</button>${mestNodig(p, d) ? `<button class="knop klein" data-giet="mest" data-id="${E(p.id)}" aria-label="Water en mest gegeven: ${n}">Water en mest</button>` : ""}<button class="knop klein" data-giet="nat" data-id="${E(p.id)}" aria-label="Nog nat: ${n}">Nog nat</button><button class="knop klein" data-giet="kurk" data-id="${E(p.id)}" aria-label="Was kurkdroog, water gegeven: ${n}">Was kurkdroog</button></div></div></article>`; }).join("")}
    ${doen.length > 1 ? `<div class="kn"><button class="knop" data-allesgiet>${gedaan.size ? "De rest" : doen.length === 2 ? "Allebei" : `Alle ${doen.length}`} water gegeven</button></div>` : ""}
    <section class="${td.length || vertrek.length ? "sec" : ""}"><div class="rr"><h2>${td.length ? "Later aan de beurt" : "Alle planten"}</h2>${plus("planten", "Plant", "Een plant toevoegen")}</div>${later.map(p => plantRij(p, `${p.plek ? p.plek + ". " : ""}${p.gok ? "Over ongeveer" : "Over"} ${mv(p.over, "dag", "dagen")}`)).join("") || `<p class="leeg">Alle planten staan hierboven.</p>`}</section>
    <section class="sec"><h2>Deze maand</h2><p class="mut">${E((inhoud("plantgids").maanden || [])[d.getMonth()] || "")}</p></section>
    <section class="sec"><h2>Wat scheelt er?</h2>${(inhoud("plantgids").hulp || []).map(h => `<details><summary>${E(h.v)}</summary><p>${E(h.a)}</p></details>`).join("")}</section></div>`;
  },
  reizen() {
    const d = nu(), l = reizen(), k = l.filter(r => !voorbij(r, d)), al = l.filter(r => voorbij(r, d)).reverse(), jaren = new Map();
    for (const r of al) { const j = isDatum(r.van) ? r.van.slice(0, 4) : "Datum onbekend"; jaren.set(j, [...(jaren.get(j) || []), r]); }
    const orde = [...jaren].sort((a, b) => (a[0] > b[0] ? -1 : 1) * (isNaN(a[0]) === isNaN(b[0]) ? 1 : -1)), periode = r => isDatum(r.van) ? (isDatum(r.tot) && r.tot !== r.van ? `${dagT(vanIso(r.van), {day: "numeric", month: "short"})} tot ${dagT(vanIso(r.tot), {day: "numeric", month: "short"})}` : dagT(vanIso(r.van), {day: "numeric", month: "long"})) : "";
    return `<header class="kop"><div class="rr"><h1>Reizen</h1>${plus("reizen", "Reis", "Een reis toevoegen")}</div><p>Waar je heen gaat en waar je al was</p></header><div class="pad" style="padding-top:18px">
    ${k.map((r, i) => { const n = isDatum(r.van) ? dagenTussen(d, vanIso(r.van)) : null; return `<article class="kaart" style="min-height:${i ? 150 : 230}px"><img src="img/${beeld(r.img)}.webp" alt="" style="object-position:50% 52%"><button class="in" data-reis="${E(r.id)}"><em>${n === null ? "Datum nog open" : n > 0 ? `Nog ${mv(n, "dag", "dagen")}` : "Nu bezig"}</em><h2>${E(r.naam)}</h2><span>${E(r.nota)}</span></button></article>`; }).join("") || `<p class="leeg">Nog geen reis gepland.${LOK && !l.length ? " Stonden hier reizen? Open de startlink uit je chat met Claude opnieuw en zet de app opnieuw op je beginscherm." : ""}</p>`}
    <section class="sec"><h2>Al geweest</h2>${orde.map(([j, x]) => `<h3 class="jaar">${E(j)}</h3>${x.map(r => rij(`data-reis="${E(r.id)}"`, "", r.naam, [periode(r), r.nota].filter(Boolean).join(". "))).join("")}`).join("") || `<p class="leeg">Een reis die voorbij is, komt vanzelf hier.</p>`}</section>${LOK ? `<section class="hint"><h3>Back-up</h3><p class="mut sm">Alles wat je invult, staat alleen op dit toestel. Bewaar af en toe een kopie, bijvoorbeeld in Bestanden.</p><div class="kn"><button class="knop klein" data-backup>Back-up bewaren</button><label class="knop klein foto">Back-up terugzetten<input type="file" accept=".json,application/json" data-herstel></label></div></section>` : ""}</div>`;
  }
};
const tabNu = () => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : h === "ons" ? "reizen" : "vandaag"; };
const klaarVoor = t => NODIG[t].every(is);
const sleutel = el => el.tagName.toLowerCase() + [...el.attributes].filter(a => a.name === "href" || a.name.startsWith("data-")).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
let vorig = "", vorigeTab = "", navVan = "";
function toon(boven = true) {
  const t = tabNu(), y = scrollY, klaar = klaarVoor(t), html = klaar ? V[t]() : `<p class="laad">Even de koffie zetten…</p>`;
  if (navVan !== t) { navVan = t; nav.innerHTML = TABS.map(([id, n, i]) => `<a href="#${id}"${id === t ? ' aria-current="page"' : ""}>${svg(i)}${n}</a>`).join(""); }
  if (html === vorig && t === vorigeTab) { if (boven) scrollTo(0, 0); return; }
  const zelfde = t === vorigeTab, act = document.activeElement, sl = zelfde && act !== app && app.contains(act) ? sleutel(act) : "", plaats = sl ? [...app.querySelectorAll(sl)].indexOf(act) : 0, st = zelfde ? $(".stad")?.scrollLeft : 0;
  const los = zelfde ? [...app.querySelectorAll("details[open] summary")].map(s => s.textContent.replace(/ \(\d+\)$/, "")) : [];
  app.innerHTML = vorig = html; vorigeTab = t; if (st) $(".stad").scrollLeft = st;
  app.querySelectorAll("details").forEach(x => { if (los.includes(x.firstElementChild.textContent.replace(/ \(\d+\)$/, ""))) x.open = true; });
  scrollTo(0, boven ? 0 : y);
  if (sl && !dlg.open) { const k = app.querySelectorAll(sl); (k[plaats] || k[0] || app).focus({preventScroll: true}); }
  const h = $("#held"); if (h && !matchMedia("(prefers-reduced-motion: reduce)").matches) { const im = $("img", h); h.onpointermove = e => { const r = h.getBoundingClientRect(); im.style.transform = `translate3d(${-10 * ((e.clientX - r.left) / r.width * 2 - 1)}px,${-7 * ((e.clientY - r.top) / r.height * 2 - 1)}px,0)`; }; h.onpointerleave = () => { im.style.transform = ""; }; }
}

// Vensters: kop met kruisje blijft staan, ernaast tikken sluit, en ingevulde tekst gaat niet zomaar verloren.
let vuil = false, gewaarschuwd = false, opener = "", neer = null;
function venster(titel, html) {
  const act = document.activeElement; if (!dlg.open) opener = act && app.contains(act) && act !== app ? sleutel(act) : "";
  const y = dlg.open ? dlg.scrollTop : 0, zelf = dlg.dataset.t === titel; vuil = gewaarschuwd = false; dlg.dataset.t = titel;
  dlg.innerHTML = `<div class="dkop"><h2 id="dt" tabindex="-1">${E(titel)}</h2><button class="weg" type="button" data-sluit aria-label="Sluiten">${svg("kruis")}</button></div>${html}`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = zelf ? y : 0; $("#dt").focus({preventScroll: true});
}
const sluit = () => { if (vuil && !gewaarschuwd) { gewaarschuwd = true; return toast("Nog niet bewaard. Tik nog eens om toch te sluiten."); } vuil = false; dlg.close(); };
dlg.addEventListener("input", e => { if (e.target.dataset.foto) return; vuil = true; gewaarschuwd = false; });
dlg.addEventListener("cancel", e => { e.preventDefault(); sluit(); });
dlg.addEventListener("close", () => { vuil = false; (opener && $(opener) || app).focus({preventScroll: true}); });
dlg.addEventListener("pointerdown", e => { neer = e.target; });
dlg.addEventListener("click", e => { if (e.target !== dlg || neer !== dlg) return; const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sluit(); });

// Eén formulierbouwer. "kort" is het aantal velden dat altijd zichtbaar is, de rest zit onder Meer details.
const F = {
  uitstappen: {t: "Nieuwe uitstap", kort: 4, v: [["naam", "Naam", "r"], ["weer", "Voor welk weer", [["droog", "Droog"], ["nat", "Regen"]]], ["min", "Minuten rijden", "n"], ["tekst", "Wat is er te doen", "a"], ["plek", "Adres of plaats (voor de route)"], ["url", "Website", "u"], ["let", "Openingsuren, prijs of reservatie", "a"], ["tot", "Loopt tot (mag leeg)", "d"], ["img", "Sfeerbeeld", BEELD]], st: {weer: "droog", min: 30, img: "vaart"}},
  planten: {t: "Nieuwe plant", kort: 4, v: [["naam", "Naam", "r"], ["plek", "Waar staat ze"], ["herken", "Hoe ziet ze eruit"], ["w", "Laatst water gegeven", "d"], ["zomer", "Water om de … dagen (zomer)", "n"], ["winter", "Water om de … dagen (winter)", "n"], ["water", "Hoe water geven", "a"], ["licht", "Licht", "a"], ["mest", "Mest om de … dagen (0 is geen)", "n"], ["mesttekst", "Welke mest"], ["verpot", "Verpotten", "a"], ["verpotOp", "Laatst verpot", "d"], ["snoei", "Snoeien en stekken", "a"], ["nota", "Eigen notities", "a"]], st: {zomer: 8, winter: 12, mest: 42, w: van}},
  reizen: {t: "Nieuwe reis", kort: 4, v: [["naam", "Waarheen", "r"], ["van", "Vertrek", "d"], ["tot", "Terug", "d"], ["nota", "Korte beschrijving"], ["plan", "Planning, één regel per dag, bv. Za 26: aankomst", "a"], ["url", "Link naar reisplan", "u"], ["img", "Sfeerbeeld", BEELD]], st: {img: "heuvel"}},
  agenda: {t: "Nieuwe datum", kort: 4, v: [["titel", "Wat", "r"], ["datum", "Wanneer", "dr"], ["uur", "Uur", "t"], ["nota", "Notitie", "a"], ["url", "Link", "u"]], st: {}},
  weetjes: {t: "Jouw weetje", kort: 2, v: [["k", "Het weetje", "ar"], ["u", "Extra uitleg", "a"]], st: {}},
  lijst: {t: "Nog te doen", kort: 3, v: [["naam", "Wat", "r"], ["score", "Score", [["", "Geen score"], ["1", "1 op 5"], ["2", "2 op 5"], ["3", "3 op 5"], ["4", "4 op 5"], ["5", "5 op 5"]]], ["nota", "Notitie", "a"]], st: {}}
};
function formulier(soort, id, sub) {
  const f = F[soort], x = id ? vind(soort, id) : Object.fromEntries(Object.entries(f.st).map(([k, v]) => [k, typeof v === "function" ? v() : v])); if (!x) return;
  const srt = sub || x.soort || "", velden = f.v.filter(([k]) => !(k === "score" && srt !== "geweest"));
  const veld = ([k, l, s = ""]) => { const a = `id="f-${k}" name="${k}"`, v = E(x[k] ?? ""), r = typeof s === "string" && s.includes("r") ? " required" : "";
    return `<label for="f-${k}">${E(l)}${Array.isArray(s) ? `<select ${a}>${s.map(([w, t]) => `<option value="${w}"${String(x[k] ?? "") === w ? " selected" : ""}>${t}</option>`).join("")}</select>` : s[0] === "a" ? `<textarea ${a} maxlength="2000"${r}>${v}</textarea>` : `<input ${a} value="${v}"${r} maxlength="300" type="${{d: "date", n: "number", t: "time"}[s[0]] || "text"}"${s === "n" ? ' min="0" max="400" inputmode="numeric"' : ""}${s[0] === "d" ? ' min="1990-01-01" max="2099-12-31"' : ""}${s === "u" ? ' inputmode="url" autocapitalize="off" placeholder="www.voorbeeld.be"' : ""}>`}</label>`; };
  const meer = velden.slice(f.kort);
  venster(id ? "Aanpassen" : soort === "lijst" && srt === "geweest" ? "Waar we al waren" : f.t, `<form novalidate data-soort="${soort}" data-id="${E(id || "")}" data-sub="${E(srt)}">${velden.slice(0, f.kort).map(veld).join("")}${meer.length ? `<details${id ? " open" : ""}><summary>Meer details</summary>${meer.map(veld).join("")}</details>` : ""}<div class="kn voet"><p class="rood" role="alert" id="ffout"></p><button class="knop vol">Bewaar</button>${id ? `<button class="knop" type="button" data-wis="${soort}" data-id="${E(id)}">Verwijder</button>` : ""}</div></form>`);
  if (!id) $("form input, form textarea", dlg)?.focus({preventScroll: true});
}
const blok = (t, x) => x ? `<div class="blok"><b>${t}</b>${E(x)}</div>` : "";
const wijzigKnop = (s, id) => `<button class="knop" data-wijzig="${s}" data-id="${E(id)}">Aanpassen</button>`;
const W = {
  uit(id) { const u = vind("uitstappen", id); if (!u) return; const q = u.plek || u.naam, wil = (k, t) => `<button class="knop" data-wil="${k}" data-id="${E(id)}" aria-pressed="${!!u[k]}">${svg("hart")}${t}</button>`;
    venster(u.naam, `<p>${E(u.tekst)}</p>${u.tijd && u.tijdTot >= van() ? `<p class="amb sm">${E(u.tijd)}</p>` : ""}${u.let ? `<p class="mut sm">${E(u.let)}</p>` : ""}<p class="mut sm">± ${E(u.min)} minuten rijden. Kijk voor je vertrekt nog even de openingsuren na.</p><div class="acties">${uitl(maps("route", q), "Route", "knop vol")}${uitl(maps("z", "parking " + q), "Parking", "knop")}${uitl(maps("z", "restaurant " + q), "Eten", "knop")}${uitl(u.url, "Website", "knop")}${wil("ik", "Ik wil dit")}${wil("zij", "Zij wil dit")}<button class="knop" data-been="${E(id)}">We zijn geweest</button>${wijzigKnop("uitstappen", id)}</div>`); },
  plant(id) { const p = vind("planten", id); if (!p) return; const n = over(p, nu()), a = (k, t, c = "") => `<button class="knop ${c}" data-giet="${k}" data-id="${E(id)}" data-dicht>${t}</button>`;
    venster(p.naam, `${fotoVan(p) ? `<img class="pgroot" src="${fotoVan(p)}" alt="Foto van ${E(p.naam)}">` : ""}${p.herken ? `<p>Zo herken je ze: ${E(p.herken.charAt(0).toLowerCase() + p.herken.slice(1))}.</p>` : ""}<p class="mut">${E(p.plek || "")}</p><p>${isDatum(p.w) ? `Laatst water: ${E(dagT(vanIso(p.w), {day: "numeric", month: "long"}))}${p.gok ? " (geschat)" : ""}. ` : ""}${n <= 0 ? "Vandaag nakijken." : `Nakijken over ${mv(n, "dag", "dagen")}.`} Ritme nu: om de ${interval(p, nu())} dagen.</p><div class="acties">${a("ok", "Water gegeven", "vol")}${mesttijd(nu()) && p.mest > 0 ? a("mest", "Water en mest") : ""}${a("nat", "Nog nat")}${a("kurk", "Was kurkdroog")}<button class="knop" data-verpot="${E(id)}">Net verpot</button><label class="knop foto">${fotoVan(p) ? "Andere foto" : "Foto toevoegen"}<input type="file" accept="image/*" data-foto="${E(id)}"></label>${wijzigKnop("planten", id)}</div>${blok("Water", p.water)}${blok("Licht", p.licht)}${blok("Mest", p.mest > 0 ? `${p.mesttekst || "Halve dosis"}, om de ${Math.round(p.mest / 7)} weken van april tot september.` : "")}${blok("Verpotten", [p.verpot, isDatum(p.verpotOp) ? `Laatst verpot op ${dagT(vanIso(p.verpotOp), {day: "numeric", month: "long", year: "numeric"})}.` : ""].filter(Boolean).join(" "))}${blok("Snoeien en stekken", p.snoei)}${blok("Eigen notities", p.nota)}`); },
  reis(id) { const r = vind("reizen", id); if (!r) return; const lang = s => dagT(vanIso(s), {day: "numeric", month: "long", year: "numeric"}), plan = String(r.plan || "").split("\n").filter(Boolean), nuR = bezigMet(r, nu()) && planVan(r, nu());
    const bk = (r.boekingen || []).map(x => `<div class="blok"><b>${E(kort2(x.van))}${isDatum(x.tot) ? " tot " + E(kort2(x.tot)) : ""}</b>${E(x.naam)}<br><span class="mut sm">${E([x.uren, x.adres, x.nota].filter(Boolean).map(t => t.replace(/\.$/, "")).join(". "))}</span>${x.adres ? `<div class="kn">${uitl(maps("route", x.adres), "Route")}</div>` : ""}</div>`).join("");
    venster(r.naam, `<p class="mut">${isDatum(r.van) ? E(lang(r.van)) : r.geweest ? "Datum onbekend" : "Datum nog open"}${isDatum(r.tot) && r.tot !== r.van ? ` tot ${E(lang(r.tot))}` : ""}</p>${r.nota ? `<p>${E(r.nota)}</p>` : ""}<div style="margin-top:14px">${plan.map(x => { const m = /^([^:]{1,14}): (.+)$/.exec(x); return m ? `<div class="dag${nuR && m[2] === nuR ? " nu" : ""}"><b>${E(m[1])}</b><span>${E(m[2])}</span></div>` : `<div class="dag" style="display:block">${E(x)}</div>`; }).join("")}</div>${bk ? `<details open><summary>Boekingen (${r.boekingen.length})</summary>${bk}</details>` : ""}<div class="kn">${uitl(r.url, "Open het reisplan", "knop vol")}${wijzigKnop("reizen", id)}</div>`); }
};
// Water, mest en "nog nat": de rij blijft staan met "Ongedaan", zodat er niets verspringt onder je vinger.
async function water(p, k) {
  const q = {...giet(p, k === "mest" ? "ok" : k, nu()), ...(k === "mest" ? {m: van()} : {})}, n = over({...p, ...q}, nu()), t = k === "nat" ? `Nog nat. Opnieuw nakijken over ${mv(n, "dag", "dagen")}.` : `${k === "mest" ? "Water en mest" : "Water"} gegeven. Opnieuw over ${mv(n, "dag", "dagen")}.`;
  gedaan.set(p.id, {oud: gedaan.get(p.id)?.oud || zonderId(p), t}); if (!await zet("planten", p.id, q)) { gedaan.delete(p.id); toon(false); return false; } return t;
}
const plantTerug = id => { const g = gedaan.get(id); gedaan.delete(id); if (g) return zet("planten", id, g.oud, true); };
const zeker = (b, d) => "zeker" in d ? true : (d.zeker = "", b.textContent = "Zeker? Tik nog eens", false);

document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, has = k => k in d;
  if (has("terug")) { const f = terug; terug = null; TE.classList.remove("aan"); try { TE.hidePopover(); } catch {} if (f) await f(); }
  else if (has("sluit")) sluit();
  else if (has("tab")) { tab = d.tab; alle = false; toon(false); }
  else if (has("alle")) { alle = !alle; toon(false); }
  else if (has("weetje")) { eigenId = ""; extra++; toon(false); }
  else if (has("nieuw")) { const [s, sub] = d.nieuw.split(":"); formulier(s, null, sub); }
  else if (has("wijzig")) formulier(d.wijzig, d.id);
  else if (has("uit")) W.uit(d.uit);
  else if (has("plant")) W.plant(d.plant);
  else if (has("reis")) W.reis(d.reis);
  else if (has("hart")) { const u = vind("uitstappen", d.hart); zet("uitstappen", u.id, {ik: !u.ik}); }
  else if (has("wil")) { const u = vind("uitstappen", d.id), aan = !u[d.wil]; zet("uitstappen", u.id, {[d.wil]: aan}); b.setAttribute("aria-pressed", aan); }
  else if (has("been")) { const u = vind("uitstappen", d.been), l = nid(); dlg.close(); if (await zet("uitstappen", u.id, {geweest: van()}) && await zet("lijst", l, {soort: "geweest", uit: u.id, naam: u.naam, nota: hoofd(dagT(nu(), {month: "long", year: "numeric"})), op: van()}, true)) toast("Staat bij Waar we al waren", async () => { await wis("lijst", l); zet("uitstappen", u.id, {geweest: ""}); }); }
  else if (has("af")) wisMetTerug("lijst", vind("lijst", d.af), "Gedaan");
  else if (has("zoek")) zoekUitstappen();
  else if (has("backup")) LOK.backup().catch(() => {});
  else if (has("ververs")) { concerten(true); google(true); }
  else if (has("stad")) { stad = d.stad; alle = false; toon(false); }
  else if (has("noteer")) { const x = (inhoud("concerten").lijst || []).find(y => y.id === d.noteer), a = x && D.agenda.find(y => y.url === x.u), y0 = b.getBoundingClientRect().top; if (!x) return;
    const taak = a ? wisMetTerug("agenda", a, "Uit je agenda gehaald") : zet("agenda", nid(), {titel: x.t, datum: x.d, uur: x.uur, nota: `${x.z}, ${x.s}`, url: x.u}, true).then(ok => ok && toast("Staat in je agenda"));
    const k = $(`[data-noteer="${CSS.escape(d.noteer)}"]`); if (k) scrollBy(0, k.getBoundingClientRect().top - y0); await taak; }
  else if (has("giet")) { const p = vind("planten", d.id), dicht = has("dicht"); if (dicht) dlg.close(); const t = await water(p, d.giet); if (dicht && t) toast(`${naamKort(p)}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`, () => plantTerug(p.id)); }
  else if (has("plantterug")) plantTerug(d.plantterug);
  else if (has("allesgiet")) { const l = plantLijst().filter(p => p.over <= 0 && !gedaan.has(p.id)); const ok = (await Promise.all(l.map(p => water(vind("planten", p.id), "ok")))).filter(Boolean).length; if (ok) toast(`${mv(ok, "plant", "planten")} water gegeven`, () => Promise.all(l.map(p => plantTerug(p.id)))); }
  else if (has("verpot")) { const p = vind("planten", d.verpot), o = p.verpotOp || ""; dlg.close(); if (await zet("planten", p.id, {verpotOp: van()})) toast(`${naamKort(p)} verpot. Acht weken geen mest.`, () => zet("planten", p.id, {verpotOp: o})); }
  else if (has("plak")) { venster("Haar hartjes", `<form novalidate data-soort="plak"><p class="mut">Kopieer haar bericht uit WhatsApp en plak het hier.</p><label for="f-link">Bericht of link<textarea id="f-link" name="link"></textarea></label><div class="kn voet"><p class="rood" role="alert" id="ffout"></p><button class="knop vol">Toevoegen</button></div></form>`); $("#f-link").focus(); }
  else if (has("wis")) {
    const x = vind(d.wis, d.id); if (!x) return; if (d.wis !== "lijst" && !zeker(b, d)) return; vuil = false; dlg.close();
    if (d.wis === "uitstappen" && x.vast) { if (await zet("uitstappen", x.id, {weg: true})) toast("Verwijderd", () => zet("uitstappen", x.id, {weg: false})); }
    else { const u = d.wis === "lijst" && x.uit && vind("uitstappen", x.uit); if (u) zet("uitstappen", u.id, {geweest: ""}); if (d.wis === "weetjes") eigenId = ""; if (await wis(d.wis, x.id)) toast("Verwijderd", () => { if (u) zet("uitstappen", u.id, {geweest: x.op || van()}); return zet(d.wis, x.id, zonderId(x), true); }); }
  }
});
dlg.addEventListener("change", async e => {
  const id = e.target.dataset.foto, f = e.target.files?.[0]; if (!id || !f) return;
  try { const foto = await verklein(f); if (foto.length > 200000) throw 0; if (await zet("planten", id, {foto})) { if (dlg.open) W.plant(id); toast("Foto bewaard"); } }
  catch { toast("Die foto lukte niet. Kies een andere."); }
});
dlg.addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target, s = f.dataset.soort, id = f.dataset.id, v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim()])), mis = (t, k) => { $("#ffout").textContent = t; const el = k && $("#f-" + k); if (el) { const h = el.closest("details"); if (h) h.open = true; el.focus(); } };
  if (s === "plak") { const ids = leesHart(v.link); if (!ids) return mis("In dit bericht zitten geen hartjes. Kopieer het volledige bericht, met de link erbij.", "link"); vuil = false; dlg.close(); const l = D.uitstappen.filter(u => ids.includes(u.id)), ok = (await Promise.all(l.map(u => u.zij || zet("uitstappen", u.id, {zij: true})))).filter(Boolean).length; return toast(`${mv(ok, "hartje", "hartjes")} van haar ontvangen`); }
  for (const [k, l, t = ""] of F[s].v) {
    if (!(k in v)) continue;
    if (t === "n") v[k] = Math.min(400, Math.max(0, Math.round(+v[k]) || 0));
    if (t[0] === "d" && v[k] && !isDatum(v[k])) return mis(`Kijk de datum na bij "${l}".`, k);
    if (t === "u" && v[k]) { v[k] = v[k].replace(/^http:\/\//i, "https://"); if (!/^https:\/\//i.test(v[k])) v[k] = "https://" + v[k]; try { if (!new URL(v[k]).hostname.includes(".")) throw 0; } catch { return mis("Dat is geen geldige link.", k); } }
    if (typeof t === "string" && t.includes("r") && !v[k]) return mis(`Vul nog in: ${l.toLowerCase()}.`, k);
  }
  if (s === "planten") {
    v.zomer = v.zomer || 8; v.winter = v.winter || 12; const o = id && vind(s, id); if (!v.w) v.w = van(); if (!o || o.w !== v.w) { v.gok = false; v.later = ""; }
    const woord = v.naam.toLowerCase().split(/[^a-zà-ü]+/).filter(x => x.length > 4), m = !o && !v.water && D.planten.find(p => woord.some(x => (p.naam || "").toLowerCase().includes(x)));
    if (m) for (const k of ["water", "licht", "mesttekst", "verpot", "snoei", "zomer", "winter", "mest"]) if (m[k] !== undefined) v[k] = m[k];
  }
  if (s === "reizen" && v.van && v.tot && v.tot < v.van) return mis("De terugreis ligt voor het vertrek.", "tot");
  if (s === "lijst" && !id) { v.soort = f.dataset.sub; v.op = van(); }
  const nw = id || nid(); vuil = false; dlg.close(); if (s === "weetjes") { eigenId = nw; if (tabNu() === "vandaag") scrollTo(0, 0); }
  if (await zet(s, nw, v, !id)) toast(s === "agenda" && v.datum < van() ? "Bewaard bij Voorbij" : s === "reizen" && v.van && voorbij(v, nu()) ? "Bewaard bij Al geweest" : "Bewaard");
});
app.addEventListener("change", async e => { if (!("herstel" in e.target.dataset)) return; const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { await LOK.terug(f); toast("Back-up teruggezet"); } catch { toast("Dat is geen back-up van Goesting"); } });
const ververs = () => { google(); if (tabNu() === "agenda") concerten(); };
addEventListener("hashchange", () => { alle = false; volgorde = null; extra = 0; eigenId = ""; gedaan.clear(); if (dlg.open) { vuil = false; dlg.close(); } toon(); ververs(); });
let dag = van(); const nieuweDag = () => { if (van() !== dag) { dag = van(); extra = 0; eigenId = ""; volgorde = null; gedaan.clear(); toon(); } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) { nieuweDag(); ververs(); } }); setInterval(() => { if (!document.hidden) nieuweDag(); }, 60000);
let klok; const fout = t => { clearTimeout(klok); if (klaarVoor(tabNu())) return; vorig = ""; app.innerHTML = `<div class="fout"><h2>Goesting kan je gegevens nu niet laden</h2><p class="mut" style="margin-top:8px">${t}</p></div>`; };
(async () => {
  toon(); klok = setTimeout(() => fout("Controleer je internet en open de app opnieuw."), 15000);
  db = await window.claude?.use("db"); if (!db) return fout("Open Goesting in de Claude-app, aangemeld met je eigen account.");
  window.claude.use("sample").then(x => { sample = x; }).catch(() => {});
  window.claude.use("mcp").then(x => { mcp = x; ververs(); }).catch(() => {});
  for (const s of SOORTEN) db.collection(s).onSnapshot(q => {
    if (q.metadata?.fromCache && !q.docs.length && !is(s)) return;
    const eerst = !is(s); D[s] = q.docs.map(x => ({...x.data(), ...lok.get(`${s}/${x.id}`)?.v, id: x.id})); binnen.add(s);
    if (klaarVoor(tabNu())) clearTimeout(klok); toon(false); if (eerst && s === "inhoud") ververs();
  }, () => fout("De opslag antwoordt niet. Open de app straks opnieuw."));
})();

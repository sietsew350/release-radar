// Verstuurt meldingen naar de Release Radar op je iPhone.
// Draait in GitHub Actions (zie .github/workflows/meldingen.yml).
// Heeft het geheim PUSH_CONFIG nodig: dat maakt de app zelf aan via "Zet meldingen aan".
import webpush from "web-push";
import {execFileSync} from "node:child_process";
import fs from "node:fs";

const raw = (process.env.PUSH_CONFIG || "").trim();
if (!raw) { console.log("Geen PUSH_CONFIG-geheim ingesteld: niets te versturen."); process.exit(0); }
const cfg = JSON.parse(raw);
webpush.setVapidDetails(cfg.subject || "https://sietsew350.github.io/release-radar/", cfg.pub, cfg.priv);

const send = async p => {
  const body = JSON.stringify(p);
  if (process.env.DRY_RUN) { console.log("DRY_RUN", body.length, body); return; }
  for (const s of cfg.subs || []) {
    try { const r = await webpush.sendNotification(s, body, {TTL: 86400}); console.log("Verstuurd:", p.k, r.statusCode); }
    catch (e) {
      console.log("Versturen mislukt:", e.statusCode, e.body || e.message);
      if (e.statusCode === 404 || e.statusCode === 410) console.log("Dit toestel is niet meer ingeschreven. Zet meldingen opnieuw aan in de app.");
      process.exitCode = 1;
    }
  }
};

const today = new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Brussels"}).format(new Date());
const cur = JSON.parse(fs.readFileSync("data/releases.json", "utf8"));
const ev = process.env.EVENT, before = process.env.BEFORE || "";
const git = (...a) => execFileSync("git", a, {encoding: "utf8", maxBuffer: 1 << 26});

const avail = s => !/uitverkocht|niet meer|nakijken/i.test(s || "") && /voorraad|online|beperkt|laatste|drankenhandel|\bbij\b|max\./i.test(s || "");

const updates = old => {
  const oldR = new Map(old.releases.map(r => [r.id, r])), oldC = new Set(old.calendar.map(c => c.id));
  const n = cur.releases.filter(r => !oldR.has(r.id));
  const c = cur.calendar.filter(e => !oldC.has(e.id));
  const s = cur.releases.filter(r => {
    const o = oldR.get(r.id); if (!o) return false;
    return (avail(r.stock) && !avail(o.stock)) || (r.shop && r.shop.u && (!o.shop || o.shop.u !== r.shop.u));
  });
  const shop = r => (r.shop && r.shop.n) || "";
  return {k: "upd", nn: n.length, nc: c.length,
    n: n.slice(0, 10).map(r => [r.id, r.b, r.n, shop(r)]),
    c: c.slice(0, 6).map(e => [e.id, e.title]),
    s: s.slice(0, 10).map(r => [r.id, r.b, r.n, shop(r)])};
};

// Twee tijdstippen in de workflow: kies het juiste naargelang zomer- of wintertijd.
const summer = new Intl.DateTimeFormat("en", {timeZone: "Europe/Brussels", timeZoneName: "shortOffset"}).format(new Date()).includes("GMT+2");
if (ev === "schedule" && process.env.SCHEDULE && process.env.SCHEDULE.startsWith(summer ? "50 7" : "50 6")) {
  console.log("Ander tijdstip voor " + (summer ? "zomertijd" : "wintertijd") + ": overslaan.");
} else if (ev === "schedule") {
  const items = cur.calendar.filter(e => e.date === today);
  if (items.length) await send({k: "today", i: items.map(e => [e.id, e.title, e.brewery])});
  else console.log("Vandaag (" + today + ") staat er niets op de agenda.");
} else if (ev === "push") {
  if (!/^[0-9a-f]{40}$/.test(before) || /^0+$/.test(before)) { console.log("Geen vorige versie om mee te vergelijken."); process.exit(0); }
  const changed = git("diff", "--name-only", before, "HEAD").split("\n");
  if (changed.includes("push/ping.txt")) await send({k: "test"});
  if (changed.includes("data/releases.json")) {
    let old; try { old = JSON.parse(git("show", before + ":data/releases.json")); } catch (e) { console.log("Vorige gegevens niet gevonden."); process.exit(0); }
    const p = updates(old);
    if (p.nn || p.nc || p.s.length) await send(p);
    else console.log("Geen nieuwe releases, drops of voorraad.");
  }
} else {
  await send({k: "test"});
}

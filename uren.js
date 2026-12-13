/* Release Radar - openingsuren lezen (OpenStreetMap-formaat "opening_hours")
   Kent de gewone vormen: "Mo-Fr 11:00-23:00; Sa 10:00-02:00; Su off", "24/7", meerdere tijdvakken,
   dagenlijsten, tijden na middernacht en "16:00+" (open einde). Regels voor feestdagen, maanden of
   datums worden overgeslagen. Iets wat het niet begrijpt: dan geeft het niets terug in plaats van te gokken. */
(() => {
  const DAY = {Mo: 0, Tu: 1, We: 2, Th: 3, Fr: 4, Sa: 5, Su: 6};
  const SKIP = /\b(PH|SH|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|easter|\d{4})\b/;
  const days = sel => {
    const out = new Set();
    for (const part of sel.split(",")) {
      const m = part.trim().match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
      if (!m) return null;
      const a = DAY[m[1]], b = m[2] ? DAY[m[2]] : a;
      for (let i = a; ; i = (i + 1) % 7) { out.add(i); if (i === b) break }
    }
    return out;
  };
  const tm = s => { const m = s.match(/^(\d{1,2}):(\d{2})$/); return m && +m[1] <= 48 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null };
  const spans = s => {
    const out = [];
    for (const part of s.split(",")) {
      const p = part.trim();
      let m = p.match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\+?$/);
      if (m) { const a = tm(m[1]); let b = tm(m[2]); if (a == null || b == null) return null; if (b <= a) b += 1440; out.push([a, b, false]); continue }
      m = p.match(/^(\d{1,2}:\d{2})\+$/);
      if (m) { const a = tm(m[1]); if (a == null) return null; out.push([a, Math.max(a + 180, 1620), true]); continue } // open einde: sluituur onbekend, we rekenen tot 03:00
      return null;
    }
    return out;
  };
  // geeft per dag (0 = maandag) een lijst [begin, einde, openEinde] in minuten, of null
  const parse = raw => {
    let s = String(raw || "").trim(); if (!s) return null;
    if (/^24\/7$/.test(s)) return Array.from({length: 7}, () => [[0, 1440, false]]);
    const week = Array.from({length: 7}, () => null);
    // regels: gescheiden door ";" of "||", of door een komma gevolgd door een nieuwe dag
    const rules = s.replace(/\|\|/g, ";").replace(/(\d{2}\+?|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b)/g, "$1;").split(";").map(x => x.trim()).filter(Boolean);
    let any = false;
    for (let r of rules) {
      if (SKIP.test(r)) continue;
      const hadNote = /"/.test(r);
      r = r.replace(/"[^"]*"/g, "").trim();
      const m = r.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)+)?(.*)$/);
      const sel = m[1] ? days(m[1].trim().replace(/,$/, "")) : new Set([0, 1, 2, 3, 4, 5, 6]);
      if (!sel) return null;
      const rest = m[2].trim();
      let sp;
      if (/^(off|closed)$/i.test(rest)) sp = [];
      else if (rest === "") { if (hadNote) continue; return null } // bv. Sa "op afspraak": die dag overslaan, de rest blijft geldig
      else if ((sp = spans(rest)) === null) return null;
      sel.forEach(d => { week[d] = sp }); any = true;
    }
    if (!any) return null;
    return week.map(x => x || []);
  };
  const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") };
  const dIdx = date => (date.getDay() + 6) % 7;
  // open op dit moment? geeft {open, until, openEnd} of {open:false, next:{inDays, at}}
  const at = (week, date) => {
    const d = dIdx(date), m = date.getHours() * 60 + date.getMinutes();
    for (const [a, b, oe] of week[d]) if (m >= a && m < b) return {open: true, until: b, openEnd: oe, left: b - m};
    for (const [a, b, oe] of week[(d + 6) % 7]) if (b > 1440 && m < b - 1440) return {open: true, until: b - 1440, openEnd: oe, left: b - 1440 - m};
    for (let k = 0; k < 7; k++) {
      const list = week[(d + k) % 7].filter(([a]) => k > 0 || a > m).sort((x, y) => x[0] - y[0]);
      if (list.length) return {open: false, next: {inDays: k, at: list[0][0]}};
    }
    return {open: false, next: null};
  };
  const NAMES = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
  // korte tekst voor in de lijst
  const label = (raw, date = new Date()) => {
    const w = parse(raw); if (!w) return null;
    const s = at(w, date);
    if (s.open) {
      if (w.every(l => l.some(([x, y]) => x === 0 && y >= 1440))) return {c: "open", t: "Dag en nacht open"};
      if (s.openEnd) return {c: "open", t: "Open"};
      return {c: s.left <= 45 ? "soon" : "open", t: (s.left <= 45 ? "Sluit om " : "Open · tot ") + hhmm(s.until)};
    }
    if (!s.next) return {c: "closed", t: "Gesloten"};
    const when = s.next.inDays === 0 ? "" : s.next.inDays === 1 ? "morgen " : NAMES[(dIdx(date) + s.next.inDays) % 7] + " ";
    return {c: "closed", t: `Gesloten · opent ${when}${hhmm(s.next.at)}`};
  };
  // open op tijdstip t en nog de volledige `stay` minuten (of open einde)?  null = onbekend
  const openFor = (raw, date, stay) => {
    const w = parse(raw); if (!w) return null;
    const s = at(w, date);
    return s.open ? (s.openEnd || s.left >= stay) : false;
  };
  const closesAt = (raw, date) => { const w = parse(raw); if (!w) return null; const s = at(w, date); return s.open && !s.openEnd ? hhmm(s.until) : null };
  const left = (raw, date) => { const w = parse(raw); if (!w) return null; const s = at(w, date); return s.open && !s.openEnd ? s.left : null };
  const api = {parse, label, openFor, closesAt, left, hhmm};
  if (typeof window !== "undefined") window.RRH = api; else module.exports = api;
})();

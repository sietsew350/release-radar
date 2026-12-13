// Houdt de prijsgeschiedenis per bier bij in data/prices.json.
// Formaat: {"<release-id>": [["YYYY-MM-DD", 12.5, "€12,50"], ...]}  (alleen wijzigingen)
// Gebruik: node push/prices.mjs            -> huidige data/releases.json toevoegen
//          node push/prices.mjs --history  -> ook alle vroegere versies uit git
import fs from "node:fs";
import {execFileSync} from "node:child_process";

const FILE = "data/prices.json";
const hist = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
const value = p => { const m = String(p || "").match(/€\s*(\d+(?:[.,]\d+)?)/); return m ? +m[1].replace(",", ".") : null; };

const add = data => {
  const day = data.updated;
  for (const r of data.releases || []) {
    const v = value(r.price); if (v === null) continue;
    const h = hist[r.id] || (hist[r.id] = []);
    const last = h[h.length - 1];
    if (last && last[0] > day) continue;
    if (!last || last[1] !== v) h.push([day, v, r.price]);
  }
};

if (process.argv.includes("--history")) {
  const revs = execFileSync("git", ["log", "--reverse", "--format=%H", "--", "data/releases.json"], {encoding: "utf8"}).trim().split("\n").filter(Boolean);
  for (const c of revs) { try { add(JSON.parse(execFileSync("git", ["show", c + ":data/releases.json"], {encoding: "utf8", maxBuffer: 1 << 26}))); } catch (e) {} }
}
add(JSON.parse(fs.readFileSync("data/releases.json", "utf8")));
const sorted = Object.fromEntries(Object.keys(hist).sort().map(k => [k, hist[k]]));
const out = JSON.stringify(sorted, null, 1) + "\n";
if (!fs.existsSync(FILE) || fs.readFileSync(FILE, "utf8") !== out) { fs.writeFileSync(FILE, out); console.log("Prijzen bijgewerkt."); } else console.log("Geen prijswijzigingen.");

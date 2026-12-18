// node goesting/test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import * as L from "./logica.js";
const lees = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const U = lees("data/uitstappen.json").uitstappen, W = lees("data/weetjes.json"), P = lees("data/planten.json"), B = lees("../data/releases.json");
const leeg = L.schoon({}), d = new Date(2026, 11, 19);
assert.match(L.weetjeVan(W, new Date(2026, 11, 18)).w, /Goathland/);
assert.notEqual(L.weetjeVan(W, d).w, L.weetjeVan(W, new Date(2026, 11, 18)).w);
assert.equal(new Set(U.map(u => u.id)).size, U.length); assert.equal(new Set(P.map(p => p.id)).size, P.length);
for (const u of U) { assert.ok(fs.existsSync(new URL(`img/${u.img}.webp`, import.meta.url)), u.img); assert.ok(u.url.startsWith("https://")); assert.ok(u.min <= 60); }
for (const w of ["droog", "nat"]) for (let i = 0; i < 120; i++) { const k = L.kies(U, w, new Date(2026, 11, 18 + i), leeg); assert.equal(k.length, 3); assert.equal(new Set(k.map(x => x.img)).size, 3); }
const st = L.schoon({ik: {kemmel: 1}, zij: {kemmel: 1}}); assert.equal(L.kies(U, "droog", d, st)[0].id, "kemmel");
assert.ok(!L.kies(U, "droog", d, L.schoon({geweest: [{id: "kemmel", naam: "x"}], ik: {kemmel: 1}, zij: {kemmel: 1}})).some(u => u.id === "kemmel"));
assert.ok(!L.kies(U, "nat", new Date(2027, 0, 4), leeg, 99).some(u => u.id === "gaanderijen"));
assert.ok(L.kies(U, "droog", d, L.schoon({zij: {kemmel: 1, dehaan: 1, zwin: 1, damme: 1}})).length >= 4);
const p = P[0]; assert.equal(L.plantOver(p, undefined, d), null);
let s = L.plantAntwoord(p, undefined, "droog", d); assert.equal(L.plantOver(p, s, d), 18);
s = L.plantAntwoord(p, {w: "2026-12-01"}, "nat", d); assert.equal(L.plantOver(p, s, d), 3);
s = L.plantAntwoord(p, s, "kurk", d); assert.ok(L.plantOver(p, s, d) < 18 && !("uitstel" in s));
s = L.plantAntwoord(p, undefined, "nat", d); assert.equal(L.plantOver(p, s, d), 3);
const r = L.schoon({reizen: [{naam: "Azoren é", van: "2026-07-17", tot: "x"}], ik: {zwin: 1, "<b>": 1}, geproefd: ["a", 3, "<img>"]});
assert.deepEqual(r.ik, {zwin: 1}); assert.equal(r.reizen[0].tot, "");
assert.deepEqual(L.leesLink("kijk https://x.be/g/#start=" + L.pak(r)).data, r); assert.equal(L.leesLink("onzin"), null); assert.equal(L.leesLink("#hart=%%%"), null);
assert.equal(L.voegSamen(r, r).reizen.length, 1);
const b = L.bieren(B, d); assert.ok(b.nieuw.length > 3 && b.agenda.length); assert.ok(b.nieuw.every(x => x.shop.u.startsWith("https://")));
console.log("Alles in orde:", U.length, "uitstappen,", W.length, "weetjes,", b.nieuw.length, "bieren te koop");

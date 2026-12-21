'use strict';
// ═══════════════════════════════════════════════════════════════════
// testdata-model.js — de testdata (basisset + casuïstiek) als tabellen
// ───────────────────────────────────────────────────────────────────
// Leest de INSERT-regels uit seed/testdata/{,casuistiek/}<register>.seed.sql
// en geeft per register de rijen per tabel: { br: { bemiddeling: [...] }, ... }.
// Waarden zijn strings (zonder aanhalingstekens) of null. Waarden die pas
// bij het laden ontstaan (:'seed_moment') zijn hier onbekend: haal die op
// uit het register zelf. Uitzondering: :'seed_einddatum' wordt berekend zoals
// bij het laden, omdat een onbekende einddatum op een lopend record lijkt.
//
// Gebruikt door scripts/autorisatiecontrole.js om testgevallen te kiezen
// op eigenschappen (wie is betrokken) in plaats van op vaste ID's.
// ═══════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');

const SEED = path.join(__dirname, '..', '..', 'seed', 'testdata');
const REGISTERS = { ir: 'indicatieregister', br: 'bemiddelingsregister', lr: 'leveringsregister' };

// Splits een VALUES-lijst op komma's buiten aanhalingstekens.
function splitsWaarden(s) {
  const uit = [];
  let huidig = '', inString = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'") {
      if (inString && s[i + 1] === "'") { huidig += "''"; i++; continue; }
      inString = !inString;
    }
    if (c === ',' && !inString) { uit.push(huidig.trim()); huidig = ''; continue; }
    huidig += c;
  }
  uit.push(huidig.trim());
  return uit;
}

// Laatste dag van de vorige maand (UTC), als seedEinddatum in testdata-beheer.js.
// Is de testdata in een eerdere maand geladen, dan wijkt dit af van het register.
function seedEinddatum(nu = new Date()) {
  return new Date(Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth(), 0)).toISOString().slice(0, 10);
}

function waarde(ruw) {
  if (/^null$/i.test(ruw)) return null;
  if (ruw === ":'seed_einddatum'") return seedEinddatum();
  const m = ruw.match(/^'((?:[^']|'')*)'(?:::\w+)?$/);
  if (m) return m[1].replace(/''/g, "'");
  if (/^:'\w+'/.test(ruw)) return undefined;       // psql-variabele, bekend na laden
  return ruw;                                       // getal
}

/** Alle INSERT-rijen uit een SQL-tekst: [{ tabel, rij }]. Gooit bij een onleesbare INSERT. */
function leesInserts(sql, bron = 'sql') {
  const re = /INSERT INTO (?:public\.)?(\w+) \(([^)]*)\)\s*VALUES \(([^;]*?)\)\s*(?:ON CONFLICT[^;]*)?;/g;
  const uit = [];
  for (const m of sql.matchAll(re)) {
    const kolommen = m[2].split(',').map((k) => k.trim());
    const waarden = splitsWaarden(m[3]);
    if (kolommen.length !== waarden.length) throw new Error(`${bron}: ${m[1]} heeft ${kolommen.length} kolommen en ${waarden.length} waarden`);
    uit.push({ tabel: m[1], rij: Object.fromEntries(kolommen.map((k, i) => [k, waarde(waarden[i])])) });
  }
  const totaal = (sql.match(/INSERT INTO/g) || []).length;
  if (uit.length !== totaal) throw new Error(`${bron}: ${totaal - uit.length} INSERT-regel(s) niet gelezen`);
  return uit;
}

/** { ir: { tabel: [rij] }, br: {...}, lr: {...} } uit basisset en casuïstiek. */
function laadModel(dir = SEED) {
  const model = {};
  for (const [kort, naam] of Object.entries(REGISTERS)) {
    model[kort] = {};
    for (const bestand of [path.join(dir, `${naam}.seed.sql`), path.join(dir, 'casuistiek', `${naam}.seed.sql`)]) {
      if (!fs.existsSync(bestand)) continue;
      for (const { tabel, rij } of leesInserts(fs.readFileSync(bestand, 'utf8'), path.relative(dir, bestand))) {
        (model[kort][tabel] = model[kort][tabel] || []).push(rij);
      }
    }
  }
  return model;
}

module.exports = { laadModel, leesInserts, splitsWaarden };

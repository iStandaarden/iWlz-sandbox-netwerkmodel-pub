// shared/codelijsten-loader.js
//
// Runtime-loader voor de iWlz-codelijsten. Leest bij het eerste gebruik de
// codelijsten uit de vault: iwlz-specs/<productset>/codelijsten/COD*.md, voor
// de productsets met "status": "actief" in iwlz-specs/_productsets.json.
// De vault wordt bijgewerkt met scripts/specs/ophalen.js; zie
// docs/beheer/specs-bijwerken.md.
//
// Gebruik:
//   const codelijsten = require('../../shared/codelijsten-loader');
//   codelijsten.all()                 → { COD163: [[id, omschr], ...], ... }
//   codelijsten.get('COD163')         → [['190', '9VV A: ...'], ...]
//   codelijsten.label('COD163', '751') → '2VV: Beschut wonen met begeleiding en verzorging'
//   codelijsten.meta('COD163')        → { codelijstId, naam, omschrijving, count, productset }
//   codelijsten.productsets()         → ['leveringsregister-1', 'bemiddelingsregister-1', ...]
//
// Een lijst die in meer registers staat, houdt de loader per register bij.
// Zonder productset geldt de lijst van het eerste register in VOORKEUR
// (LR, BR, IR); met een productset (bijv. get('COD478', 'indicatieregister-2'))
// die van dat register.
//
// Formaat in de vault: tabel onder "## Waarden" met de kop
//   | Waarde | Documentatie | Mutatiedatum | Mutatie | Ingangsdatum | Expiratiedatum |
// Waarde → id, Documentatie → omschrijving.

'use strict';

const fs = require('fs');
const path = require('path');

// Volgorde bij een lijst die in meer registers staat (besluit E-1 in
// docs/beheer/plannen/a7-codelijsten-uit-de-vault.md).
const VOORKEUR = ['leveringsregister', 'bemiddelingsregister', 'indicatieregister'];

// Pad naar de vault. Standaard: <repo-root>/iwlz-specs, in de container
// /app/iwlz-specs (read-only mount). Override via env: IWLZ_SPECS_DIR.
function resolveDir() {
  if (process.env.IWLZ_SPECS_DIR) return process.env.IWLZ_SPECS_DIR;
  const candidates = [
    path.resolve(__dirname, '..', 'iwlz-specs'),
    path.resolve(__dirname, '..', '..', 'iwlz-specs'),
    '/app/iwlz-specs',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

const SPECS_DIR = resolveDir();

// Cellen van een tabelregel, met \| als letterlijk sluisteken.
function cellen(regel) {
  return regel.trim().replace(/^\|/, '').replace(/\|$/, '')
    .split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

function parseCodelijst(md, bestandsnaam) {
  const fm = md.match(/^---\n([\s\S]*?)\n---\n/);
  const veld = (naam) => {
    const m = fm && fm[1].match(new RegExp(`^${naam}:\\s*(.*)$`, 'm'));
    return m ? m[1].trim().replace(/^"(.*)"$/, '$1') : '';
  };
  const id = veld('code') || path.basename(bestandsnaam, '.md');
  const naam = veld('titel');

  const regels = md.split('\n');
  const kop = regels.findIndex((r) => /^# /.test(r));
  let omschrijving = '';
  for (let i = kop + 1; kop >= 0 && i < regels.length; i++) {
    if (/^## /.test(regels[i])) break;
    if (regels[i].trim()) { omschrijving = regels[i].trim(); break; }
  }

  const start = regels.findIndex((r) => /^## Waarden\s*$/.test(r));
  if (start < 0) return null;
  const waarden = [];
  let kolommen = null;
  for (let i = start + 1; i < regels.length; i++) {
    const r = regels[i];
    if (/^## /.test(r)) break;
    if (!r.trim().startsWith('|')) { if (kolommen) break; continue; }
    const c = cellen(r);
    if (!kolommen) { kolommen = c; continue; }
    if (c.every((x) => /^:?-+:?$/.test(x))) continue;
    const iWaarde = kolommen.indexOf('Waarde');
    const iDoc = kolommen.indexOf('Documentatie');
    if (iWaarde < 0 || iDoc < 0) return null;
    if (c[iWaarde] === '') continue;
    waarden.push([c[iWaarde], c[iDoc] || '']);
  }
  return { id, naam, omschrijving, waarden };
}

function actieveProductsets() {
  const f = path.join(SPECS_DIR, '_productsets.json');
  if (!fs.existsSync(f)) return [];
  const ps = JSON.parse(fs.readFileSync(f, 'utf-8'));
  const rang = (naam) => {
    const i = VOORKEUR.findIndex((v) => naam.startsWith(`${v}-`));
    return i < 0 ? VOORKEUR.length : i;
  };
  return Object.keys(ps)
    .filter((naam) => ps[naam] && ps[naam].status === 'actief')
    .sort((a, b) => rang(a) - rang(b) || a.localeCompare(b));
}

let _cache = null;

// { productsets: [...], per: { <productset>: { <COD>: { lijst, meta } } } }
function load() {
  if (_cache) return _cache;
  const productsets = actieveProductsets();
  const per = {};
  for (const ps of productsets) {
    per[ps] = {};
    const dir = path.join(SPECS_DIR, ps, 'codelijsten');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => /^COD\w+\.md$/.test(x)).sort()) {
      const cl = parseCodelijst(fs.readFileSync(path.join(dir, f), 'utf-8'), f);
      if (!cl) continue;
      per[ps][cl.id] = {
        lijst: cl.waarden,
        meta: {
          codelijstId: cl.id,
          naam: cl.naam,
          omschrijving: cl.omschrijving,
          count: cl.waarden.length,
          productset: ps,
        },
      };
    }
  }
  _cache = { productsets, per };
  return _cache;
}

// Het item van één codelijst: van de gevraagde productset, of van het eerste
// register in VOORKEUR dat de lijst heeft.
function item(codelijstId, productset) {
  const { productsets, per } = load();
  if (productset) return (per[productset] && per[productset][codelijstId]) || null;
  for (const ps of productsets) if (per[ps][codelijstId]) return per[ps][codelijstId];
  return null;
}

function all(productset) {
  const { productsets, per } = load();
  const uit = {};
  for (const ps of productset ? [productset] : [...productsets].reverse()) {
    for (const [id, it] of Object.entries(per[ps] || {})) uit[id] = it.lijst;
  }
  return Object.fromEntries(Object.keys(uit).sort().map((id) => [id, uit[id]]));
}

function get(codelijstId, productset) {
  const it = item(codelijstId, productset);
  return it ? it.lijst : null;
}

function label(codelijstId, code, productset) {
  const lst = get(codelijstId, productset);
  if (!lst) return null;
  const hit = lst.find(([id]) => id === String(code));
  return hit ? hit[1] : null;
}

function meta(codelijstId, productset) {
  const it = item(codelijstId, productset);
  return it ? it.meta : null;
}

function productsets() {
  return [...load().productsets];
}

function reload() {
  _cache = null;
  return load();
}

module.exports = { all, get, label, meta, productsets, reload, parseCodelijst, SPECS_DIR, VOORKEUR };

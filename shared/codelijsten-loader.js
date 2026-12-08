// shared/codelijsten-loader.js
//
// Runtime-loader voor iWlz-codelijsten. Leest bij module-load alle
// iwlz-codelijsten/COD*/COD*.json bestanden in en biedt ze aan in een
// uniform formaat.
//
// Gebruik:
//   const codelijsten = require('../../shared/codelijsten-loader');
//   codelijsten.all()         → { COD163: [[id, omschr], ...], COD578: ... }
//   codelijsten.get('COD163') → [['190', '9VV A: ...'], ['191', ...], ...]
//   codelijsten.label('COD163', '751') → '2VV: Beschut wonen met begeleiding en verzorging'
//   codelijsten.meta('COD163') → { codelijstId, naam, omschrijving, count }
//
// Bron (canonical): https://github.com/iStandaarden/iWlz-codelijsten-APiWlz
// Lokale sync via: node scripts/sync-codelijsten.js
// Lokaal pad: iwlz-codelijsten/CODnnn/CODnnn.json
//
// Format:
//   { "Codelijst": { "codelijstId": "COD163", "Codelijstnaam": "...",
//     "Codewaarden": [{ "id": "751", "omschrijving": "...", "ingangsdatum": "..." }] } }
// Het veld 'codelijstId' kan ook 'CodelijstId' (hoofdletter) zijn — beide
// worden geaccepteerd.

'use strict';

const fs = require('fs');
const path = require('path');

// Pad naar codelijsten. Standaard: <repo-root>/iwlz-codelijsten
// Override via env: IWLZ_CODELIJSTEN_DIR
// Canonical sync via: node scripts/sync-codelijsten.js
function resolveDir() {
  if (process.env.IWLZ_CODELIJSTEN_DIR) return process.env.IWLZ_CODELIJSTEN_DIR;
  const candidates = [
    path.resolve(__dirname, '..', 'iwlz-codelijsten'),
    path.resolve(__dirname, '..', '..', 'iwlz-codelijsten'),
    '/app/iwlz-codelijsten',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

const CODELIJSTEN_DIR = resolveDir();

let _cache = null;
let _cacheMeta = null;

function load() {
  if (_cache) return { all: _cache, meta: _cacheMeta };
  const all = {};
  const meta = {};
  if (!fs.existsSync(CODELIJSTEN_DIR)) {
    _cache = all;
    _cacheMeta = meta;
    return { all, meta };
  }
  const dirs = fs.readdirSync(CODELIJSTEN_DIR).filter(d => /^COD\w+$/.test(d));
  for (const dir of dirs) {
    const jsonPath = path.join(CODELIJSTEN_DIR, dir, dir + '.json');
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      const cl = raw && raw.Codelijst;
      if (!cl || !Array.isArray(cl.Codewaarden)) continue;
      // Bron is niet altijd consistent: codelijstId of CodelijstId.
      // Val terug op de directory-naam wanneer het veld ontbreekt.
      const id = cl.codelijstId || cl.CodelijstId || dir;
      all[id] = cl.Codewaarden.map(cw => [String(cw.id), String(cw.omschrijving || '')]);
      meta[id] = {
        codelijstId: id,
        naam: cl.Codelijstnaam || '',
        omschrijving: cl.Codelijstomschrijving || '',
        count: all[id].length,
      };
    } catch (err) {
      // Stille skip — een corrupt bestand mag de loader niet breken
    }
  }
  _cache = all;
  _cacheMeta = meta;
  return { all, meta };
}

function all() {
  return load().all;
}

function get(codelijstId) {
  return load().all[codelijstId] || null;
}

function label(codelijstId, code) {
  const lst = get(codelijstId);
  if (!lst) return null;
  const code_s = String(code);
  const hit = lst.find(([id]) => id === code_s);
  return hit ? hit[1] : null;
}

function meta(codelijstId) {
  return load().meta[codelijstId] || null;
}

function reload() {
  _cache = null;
  _cacheMeta = null;
  return load();
}

module.exports = { all, get, label, meta, reload, CODELIJSTEN_DIR };

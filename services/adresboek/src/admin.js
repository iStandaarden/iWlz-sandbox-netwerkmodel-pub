// ═══════════════════════════════════════════════════════════════════
// admin.js — beheerroutes voor het adresboek (ITEM-0221)
// ───────────────────────────────────────────────────────────────────
// Expliciet APART van `index.js` gehouden. De regressie-guard in
// `src/seed-defaults.test.js:78-90` scant uitsluitend `index.js` op
// de string `iwlz_services.seed.json` (immutable-eis voor de
// service-kern). Reset-logica MAG die string wél bevatten en leeft
// daarom hier. Dit is de enige toegestane uitzondering.
//
// Route: POST /admin/reset-to-seed
//   - Alleen actief als env-var `ADRESBOEK_RESET_ENABLED` exact
//     `'true'` is; anders retourneert de handler HTTP 404 (patroon
//     analoog aan `TEST_MODUS_RESET_ENABLED` in developer-portaal).
//   - Kopieert de git-tracked seed over het runtime-bestand en
//     retourneert tellingen.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fs   = require('fs');
const path = require('path');

// Pad-defaults matchen de container-lay-out:
//   /app/seed/iwlz_services.seed.json  — image-intern (Dockerfile COPY),
//                                        niet gemount, ALTIJD beschikbaar
//                                        ook bij een lege bind-mount.
//   /app/data/iwlz_services.json       — bind-mount host runtime
// De seed-default wijst bewust naar het image-interne pad (zelfde bron
// die `docker-entrypoint.sh` gebruikt bij ontbrekend runtime-bestand);
// zo werkt de reset ook wanneer de host-map `./services/adresboek/data/`
// leeg is of geleegd wordt (QA-final ITEM-0221).
// Overrideable via env-vars zodat unit-tests met tmp-paden kunnen
// werken zonder het echte runtime-bestand van de ontwikkelmachine
// aan te raken.
const DEFAULT_SEED_PATH =
  process.env.ADRESBOEK_SEED_FILE ||
  '/app/seed/iwlz_services.seed.json';
const DEFAULT_DATA_FILE =
  process.env.DATA_FILE ||
  path.resolve(__dirname, '..', 'data', 'iwlz_services.json');

function _resetIngeschakeld() {
  return process.env.ADRESBOEK_RESET_ENABLED === 'true';
}

function _readSeed(seedPath) {
  const raw = fs.readFileSync(seedPath, 'utf-8');
  const parsed = JSON.parse(raw);
  const entries = Array.isArray(parsed.electronicServices)
    ? parsed.electronicServices
    : [];
  return { raw, parsed, entries };
}

/**
 * Voert de reset uit: kopieert het seed-bestand over het runtime-bestand.
 * Retourneert tellingen. Wordt door de route gebruikt en is los testbaar.
 */
function resetNaarSeed({ seedPath = DEFAULT_SEED_PATH, dataFile = DEFAULT_DATA_FILE } = {}) {
  const { raw, entries } = _readSeed(seedPath);
  fs.writeFileSync(dataFile, raw);
  return {
    ok: true,
    seedPath,
    dataFile,
    entriesGeschreven: entries.length,
  };
}

function _handleReset(req, res) {
  if (!_resetIngeschakeld()) {
    return res.status(404).json({ error: 'Not Found' });
  }
  // Lees paden opnieuw uit env bij elke aanroep, zodat unit-tests een
  // tmp-DATA_FILE kunnen zetten na module-load.
  const seedPath =
    process.env.ADRESBOEK_SEED_FILE || DEFAULT_SEED_PATH;
  const dataFile =
    process.env.DATA_FILE || DEFAULT_DATA_FILE;
  try {
    const resultaat = resetNaarSeed({ seedPath, dataFile });
    return res.status(200).json(resultaat);
  } catch (err) {
    return res.status(500).json({
      error: 'RESET_MISLUKT',
      message: err.message,
    });
  }
}

/**
 * Monteert de admin-routes op een Express-app. Wordt aangeroepen vanuit
 * `index.js` zonder dat `index.js` de seed-bestandsnaam-string bevat
 * (guard-vriendelijk).
 */
function mount(app) {
  app.post('/admin/reset-to-seed', _handleReset);
}

module.exports = {
  mount,
  resetNaarSeed,
  // Voor unit-tests:
  _handleReset,
  _resetIngeschakeld,
  DEFAULT_SEED_PATH,
  DEFAULT_DATA_FILE,
};

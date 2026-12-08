// ═══════════════════════════════════════════════════════════════════
// runner.js — Uitvoering van geregistreerde CT-tests (ITEM-0072)
// ───────────────────────────────────────────────────────────────────
// runAll() leest de registry, past filters toe (richting/ctId/modus),
// respecteert de LR-schakelaar en de leverancierConfig-check en levert
// per test een resultaat-record. De reporter aggregeert daarna.
//
// Schakelaars (AC-3, AC-4, AC-10, AC-12):
//   - lrAan (bool)               — false slaat lrAfhankelijk-tests over
//   - mode ('echt' | 'gefaked')  — filter op ecModi
//   - filter.richting            — 'afnemer' | 'bronhouder' | null
//   - filter.ctId                — exact ctId of null
//   - leverancierConfig          — verplicht voor bronhouder-tests
//
// Elke test krijgt zijn eigen ctx (bouwContext). Pass = fn resolvet
// zonder Error. Fail = fn gooit Error. Overgeslagen = expliciete
// skip-reden zonder fn aan te roepen.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { getAll } = require('./registry');
const { bouwContext } = require('./context');

// Fase B introduceert outbound.js; hier lazy geladen zodat runner ook
// zonder outbound-module functioneel is voor pure Fase A-use.
let _outboundHelpers = null;
function _outbound() {
  if (!_outboundHelpers) {
    try { _outboundHelpers = require('./outbound'); }
    catch { _outboundHelpers = { heeftVolledigeLeverancierConfig: () => false }; }
  }
  return _outboundHelpers;
}
function heeftVolledigeLeverancierConfig(cfg) {
  return _outbound().heeftVolledigeLeverancierConfig(cfg);
}

const DEFAULT_PEP_MOCK_BASE = process.env.PEP_URL       || 'http://pep:4004';
const DEFAULT_AUTH_URL      = process.env.NID_AUTH_URL  || 'http://auth-server:4002';
const DEFAULT_DEV_URL       = process.env.DEV_PORTAL_URL || 'http://localhost:3010';

function leesLrSchakelaar(opts) {
  if (typeof opts?.lrAan === 'boolean') return opts.lrAan;
  const env = (process.env.CT_LR_AAN || '').toLowerCase();
  return env === 'true' || env === '1' || env === 'ja';
}

function leesLeverancierConfig(opts) {
  const cfg = {
    resourceUrl: opts?.leverancierConfig?.resourceUrl || process.env.CT_LR_RESOURCE_URL || null,
    tokenUrl:    opts?.leverancierConfig?.tokenUrl    || process.env.CT_LR_TOKEN_URL    || null,
    agb:         opts?.leverancierConfig?.agb         || process.env.CT_LEVERANCIER_AGB || null,
  };
  // Alleen retourneren als minstens één veld gezet is — anders null
  if (!cfg.resourceUrl && !cfg.tokenUrl && !cfg.agb) return null;
  return cfg;
}

function ladenFixtures() {
  try {
    return require('../fixtures');
  } catch {
    return { registry: {}, ir: {}, br: {}, lr: {} };
  }
}

function moetOverslaan(test, { lrAan, filter, mode, leverancierConfig }) {
  if (filter?.ctId && test.ctId !== filter.ctId) {
    return { skip: true, reden: 'filter ctId' };
  }
  if (filter?.richting && test.richting !== filter.richting) {
    return { skip: true, reden: `filter richting=${filter.richting}` };
  }
  if (!test.ecModi.includes(mode)) {
    return { skip: true, reden: `modus '${mode}' niet ondersteund door test (ecModi: ${test.ecModi.join(',')})` };
  }
  if (test.lrAfhankelijk && !lrAan) {
    return { skip: true, reden: 'LR-schakelaar staat UIT (CT_LR_AAN=false)' };
  }
  // AC-10: bronhouder-tests vereisen een leverancierConfig in echt-modus.
  // In gefaked-modus gebruikt de test ctx.stubs (geen echt endpoint nodig).
  if (test.richting === 'bronhouder' && mode === 'echt' && !heeftVolledigeLeverancierConfig(leverancierConfig)) {
    return { skip: true, reden: 'leverancierConfig ontbreekt' };
  }
  return { skip: false };
}

async function voerTestUit(test, ctx) {
  const start = Date.now();
  try {
    await test.fn(ctx);
    return {
      ctId: test.ctId,
      titel: test.titel,
      richting: test.richting,
      specRef: test.specRef,
      mode: ctx.mode,
      status: 'pass',
      duurMs: Date.now() - start,
    };
  } catch (err) {
    return {
      ctId: test.ctId,
      titel: test.titel,
      richting: test.richting,
      specRef: test.specRef,
      mode: ctx.mode,
      status: 'fail',
      duurMs: Date.now() - start,
      fout: err.message,
      opmerkingen: err.opmerkingen || undefined,
    };
  }
}

async function runAll(opts = {}) {
  const mode              = opts.mode || 'echt';
  const lrAan             = leesLrSchakelaar(opts);
  const filter            = opts.filter || {};
  const leverancierConfig = leesLeverancierConfig(opts);
  const pepMockBaseUrl    = opts.pepMockBaseUrl || DEFAULT_PEP_MOCK_BASE;
  const authServerUrl     = opts.authServerUrl  || DEFAULT_AUTH_URL;
  const devPortalUrl      = opts.devPortalUrl   || DEFAULT_DEV_URL;
  const fixtures          = opts.fixtures || ladenFixtures();

  const resultaten = [];
  for (const test of getAll()) {
    const skip = moetOverslaan(test, { lrAan, filter, mode, leverancierConfig });
    if (skip.skip) {
      resultaten.push({
        ctId: test.ctId,
        titel: test.titel,
        richting: test.richting,
        specRef: test.specRef,
        mode,
        status: 'overgeslagen',
        duurMs: 0,
        reden: skip.reden,
      });
      continue;
    }
    const ctx = bouwContext({
      mode,
      pepMockBaseUrl,
      authServerUrl,
      devPortalUrl,
      leverancierConfig,
      fixtures,
      httpClient: opts.httpClient,
    });
    resultaten.push(await voerTestUit(test, ctx));
  }
  return resultaten;
}

module.exports = {
  runAll,
  moetOverslaan,
  leesLrSchakelaar,
  leesLeverancierConfig,
};

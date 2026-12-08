// ═══════════════════════════════════════════════════════════════════
// registry.js — Registratie-API voor CT-tests (ITEM-0072 Fase A)
// ───────────────────────────────────────────────────────────────────
// Elke CT-test registreert zichzelf via registerTest(). De runner
// leest de registry en voert per test de fn uit.
//
// Ontwerpbesluit (ITEM-0072 sectie 3, besluit 4):
//   registry.registerTest({
//     ctId, titel, specRef, richting, lrAfhankelijk, ecModi, fn
//   })
//
// Ontwerpregel: dubbele CT-id → Error bij registratie. Dit voorkomt
// stille overschrijvingen wanneer test-modules per ongeluk twee keer
// worden ingeladen.
//
// De registry is module-scoped state. Voor unit-tests biedt reset()
// een clean-slate; de productie-CLI roept reset() nooit expliciet aan.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const RICHTINGEN_TOEGESTAAN = new Set(['afnemer', 'bronhouder']);
const ECMODI_TOEGESTAAN     = new Set(['echt', 'gefaked']);

const tests = new Map();

function registerTest(def) {
  if (!def || typeof def !== 'object') {
    throw new Error('registerTest: definitie-object verplicht');
  }
  const { ctId, titel, specRef, richting, lrAfhankelijk, ecModi, fn } = def;

  if (!ctId || typeof ctId !== 'string') {
    throw new Error('registerTest: ctId (string) verplicht');
  }
  if (tests.has(ctId)) {
    throw new Error(`registerTest: duplicaat CT-id '${ctId}' — elke test moet uniek zijn`);
  }
  if (!titel || typeof titel !== 'string') {
    throw new Error(`registerTest[${ctId}]: titel (string) verplicht`);
  }
  if (!specRef || typeof specRef !== 'string') {
    throw new Error(`registerTest[${ctId}]: specRef (string) verplicht`);
  }
  if (!RICHTINGEN_TOEGESTAAN.has(richting)) {
    throw new Error(`registerTest[${ctId}]: richting moet 'afnemer' of 'bronhouder' zijn (kreeg: '${richting}')`);
  }
  if (typeof lrAfhankelijk !== 'boolean') {
    throw new Error(`registerTest[${ctId}]: lrAfhankelijk (boolean) verplicht`);
  }
  if (!Array.isArray(ecModi) || ecModi.length === 0) {
    throw new Error(`registerTest[${ctId}]: ecModi (niet-lege array) verplicht`);
  }
  for (const modus of ecModi) {
    if (!ECMODI_TOEGESTAAN.has(modus)) {
      throw new Error(`registerTest[${ctId}]: onbekende modus '${modus}' — verwacht 'echt' en/of 'gefaked'`);
    }
  }
  if (typeof fn !== 'function') {
    throw new Error(`registerTest[${ctId}]: fn (async function) verplicht`);
  }

  tests.set(ctId, {
    ctId,
    titel,
    specRef,
    richting,
    lrAfhankelijk,
    ecModi: [...ecModi],
    fn,
  });
  return true;
}

function getAll() {
  return [...tests.values()];
}

function get(ctId) {
  return tests.get(ctId) || null;
}

function reset() {
  tests.clear();
}

function size() {
  return tests.size;
}

module.exports = {
  registerTest,
  getAll,
  get,
  reset,
  size,
  RICHTINGEN_TOEGESTAAN,
  ECMODI_TOEGESTAAN,
};

// ═══════════════════════════════════════════════════════════════════
// tests/index.js — Registreert alle referentie-CT-tests (ITEM-0072)
// ───────────────────────────────────────────────────────────────────
// Elke test-module exporteert een registreer()-functie. Deze module
// roept ze op volgorde aan. Het idempotente 'duplicaat CT-id' -guard
// in registry.js voorkomt dubbele registratie bij herhaald require.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { getAll } = require('../registry');

const modules = [
  require('./ct-b-01-token'),
  require('./ct-f-01-afzender'),
];

let geregistreerd = false;
function registreerAlle() {
  if (geregistreerd) return getAll();
  for (const m of modules) m.registreer();
  geregistreerd = true;
  return getAll();
}

module.exports = { registreerAlle };

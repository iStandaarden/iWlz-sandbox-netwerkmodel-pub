'use strict';
// ═══════════════════════════════════════════════════════════════════
// register-wereld.js — welke registers raadpleegt de sandbox zelf?
// ───────────────────────────────────────────────────────────────────
// Sinds "echte registers leidend" raadplegen de voorbeeldruns van de
// ketentest-reis en de losse situaties (het ijkpunt) de echte registers
// via de PEP: `/{ir,br,lr}/graphql`, met als audience de URL van het
// echte register (RFC0014 §4.1.3: de resource-server).
//
// Terugschakelen naar de voorbeelddata van het developer-portaal kan met
// REGISTER_WERELD=mock. Dan gelden weer de PEP-mock-routes
// `/{reg}-mock/graphql` en de mock-audiences.
//
// De echte resource-URL's volgen dezelfde env-variabelen als
// token-helper.bepaalEchteAudienceUrl (Playground), zodat beide paden
// hetzelfde register raken.
// ═══════════════════════════════════════════════════════════════════

const REGISTERS = ['ir', 'br', 'lr'];

function huidigeEnv(env) {
  return env || (typeof process !== 'undefined' ? process.env : {}) || {};
}

function registerWereld(env) {
  return String(huidigeEnv(env).REGISTER_WERELD || '').toLowerCase() === 'mock' ? 'mock' : 'echt';
}

function echteResourceUrl(register, env) {
  const e = huidigeEnv(env);
  const map = {
    ir: e.INDICATIEREGISTER_RESOURCE_URL    || 'http://indicatieregister:4001/graphql',
    br: e.BEMIDDELINGSREGISTER_RESOURCE_URL || 'http://bemiddelingsregister:3003/graphql',
    lr: e.LEVERINGSREGISTER_RESOURCE_URL    || 'http://leveringsregister:3006/graphql',
  };
  return map[register] || null;
}

function mockResourceUrl(register, env) {
  const e = huidigeEnv(env);
  const map = {
    br: e.MOCK_BEMIDDELINGSREGISTER_URL || 'http://developer-portaal:3010/mock/br/graphql',
    ir: e.MOCK_INDICATIEREGISTER_URL    || 'http://developer-portaal:3010/mock/ir/graphql',
    lr: e.MOCK_LEVERINGSREGISTER_URL    || 'http://developer-portaal:3010/mock/lr/graphql',
  };
  return map[register] || null;
}

// Audience in het token = URL van het register dat de sandbox raadpleegt.
function resourceUrl(register, env) {
  return registerWereld(env) === 'mock' ? mockResourceUrl(register, env) : echteResourceUrl(register, env);
}

// PEP-pad voor een raadpleging door de sandbox zelf.
function pepPad(register, env) {
  if (!REGISTERS.includes(register)) return null;
  return registerWereld(env) === 'mock' ? `/${register}-mock/graphql` : `/${register}/graphql`;
}

function pepUrl(pepBase, register, env) {
  const pad = pepPad(register, env);
  return pad ? `${String(pepBase || '').replace(/\/+$/, '')}${pad}` : null;
}

// Een leverancier speelt de zorgaanbieder uit de casus en gebruikt daarom
// het AGB van die zorgaanbieder. In de echte registers ziet een ander AGB
// de casusgegevens niet (de autorisatie en het instelling-filter werken op
// het AGB uit het token). Vroeger loste een AGB-alias in de mock dat op;
// tegen de echte registers geven we een duidelijke melding. Met
// REGISTER_WERELD=mock geldt de oude alias nog (null = geen bezwaar).
function controleerCasusAgb(leveranciersAgb, casusAgb, env) {
  if (registerWereld(env) === 'mock') return null;
  if (!casusAgb || !leveranciersAgb || leveranciersAgb === casusAgb) return null;
  return `AGB ${leveranciersAgb} hoort niet bij deze casus. Je software speelt de zorgaanbieder ` +
    `uit de casus: gebruik AGB ${casusAgb} (registreer dat AGB in stap 1 Software aansluiten). ` +
    `De registers tonen de casusgegevens alleen aan het AGB van de casus.`;
}

module.exports = {
  REGISTERS,
  controleerCasusAgb,
  registerWereld,
  echteResourceUrl,
  mockResourceUrl,
  resourceUrl,
  pepPad,
  pepUrl,
};

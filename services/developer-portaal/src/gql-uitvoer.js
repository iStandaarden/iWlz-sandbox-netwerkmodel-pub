'use strict';
// ═══════════════════════════════════════════════════════════════════
// gql-uitvoer.js — pure helper voor de BFF-route /api/gql/uitvoer.
// ───────────────────────────────────────────────────────────────────
// ITEM-0070 fase B: verantwoordelijk voor het bepalen van het PEP-
// endpoint waar de BFF de GraphQL-query naartoe stuurt. Standaard:
// `${pepUrl}/{register}/graphql`. Bij `useMock=true`: het lean-sandbox
// mock-alias `${pepUrl}/{register}-mock/graphql` — de PEP-mock-route
// (ITEM-0070 fase A) doorloopt daar dezelfde token+PDP+veldniveau-
// autorisatie-keten en forwardt daarna naar de developer-portaal-mock
// (ITEM-0069 fixture-endpoint) i.p.v. het echte register.
//
// Uitgefactoreerd zodat de logica unit-testbaar is buiten de server.js
// listen()-flow (server.js is monolitisch en start bij require).
// ═══════════════════════════════════════════════════════════════════

/**
 * Bepaal het PEP-endpoint voor de BFF-uitvoer op basis van register en
 * useMock-vlag.
 *
 * @param {string}  pepUrl   — Basis-URL van de PEP (bv. 'http://pep:4004').
 * @param {string}  register — 'ir' | 'br' | 'lr' (route-suffix).
 * @param {boolean} useMock  — true → mock-alias `/{register}-mock/graphql`.
 * @returns {string}          — Volledige POST-URL naar PEP.
 */
function bepaalPepEndpoint(pepUrl, register, useMock) {
  const suffix = useMock === true ? `${register}-mock` : register;
  return `${pepUrl}/${suffix}/graphql`;
}

module.exports = { bepaalPepEndpoint };

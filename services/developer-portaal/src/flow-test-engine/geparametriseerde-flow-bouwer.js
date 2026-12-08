// ═══════════════════════════════════════════════════════════════════
// geparametriseerde-flow-bouwer.js — ITEM-0209 (dev-iteratie 2)
// ───────────────────────────────────────────────────────────────────
// Bouwt een geparametriseerde flow-instantie voor de gevraagde casus
// (`fixtureRef`) en virtuele-ZA-AGB (`virtueleZaAgb`) zonder de gedeelde
// registry te muteren. Retourneert `{ flow, error }`:
//   - error === null → flow is de opgebouwde flow-instantie
//   - error === { status, message } → aanroeper stuurt `res.status(status).json({ error: message })`
//
// Was eerder inline in `server.js` als `bouwGeparametriseerdeFlow`. In
// iteratie 2 uitgefactoreerd voor twee redenen:
//   1. Testbaarheid — nu kunnen we AC-6 (ongeldige `fixtureRef` → HTTP 400)
//      unit-testen zonder de hele Express-app op te tuigen.
//   2. Vooraf-validatie — `fixtureRef` wordt hier gecheckt tegen de
//      canonieke `CASUS_LIJST` uit `fixtures/registry.js`. Zonder deze
//      check gooit `casusSuffix()` pas tijdens de uitvoering
//      (`maakReferentieRun()`/`runAll()`), waardoor de fout in de buitenste
//      `catch(err)` van de route-handler belandt en HTTP 500 wordt.
//      Vóór-validatie geeft ons een schone HTTP 400 zonder afhankelijkheid
//      van foutmelding-prefix-matching.
//
// Backward-compat: als de body geen `fixtureRef` én geen `virtueleZaAgb`
// bevat, blijft de bestaande `registry.get(flowId)` het uitgangspunt. Zo
// blijven directe API-consumenten (CLI, curl) zonder wijziging werken.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowsIndex   = require('./flows');
const registry     = require('./registry');
const fixtureRegistry = require('../fixtures/registry');

const GELDIGE_CASUS_SET = new Set(fixtureRegistry.CASUS_LIJST);

function isNietLegeString(v) {
  return typeof v === 'string' && v.trim() !== '';
}

function bouwGeparametriseerdeFlow(flowId, body) {
  const b = body || {};
  const heeftFixtureRef    = isNietLegeString(b.fixtureRef);
  const heeftVirtueleZaAgb = isNietLegeString(b.virtueleZaAgb);
  const heeftOverride      = heeftFixtureRef || heeftVirtueleZaAgb;

  if (!heeftOverride) {
    const flow = registry.get(flowId);
    if (!flow) return { flow: null, error: { status: 400, message: `Onbekende flow '${flowId}'` } };
    return { flow, error: null };
  }

  // ITEM-0209 iteratie 2 (AC-6) — VOORAF valideren i.p.v. achteraf op de
  // exception-prefix matchen. Bron van waarheid is `fixtureRegistry.CASUS_LIJST`
  // (fixtures/registry.js), die ook door `casusSuffix()` wordt gebruikt om
  // de UUID-tail te genereren.
  if (heeftFixtureRef && !GELDIGE_CASUS_SET.has(b.fixtureRef)) {
    return {
      flow: null,
      error: {
        status: 400,
        message:
          `Ongeldige casus '${b.fixtureRef}' voor flow '${flowId}'. ` +
          `Kies uit: ${fixtureRegistry.CASUS_LIJST.join(', ')}.`,
      },
    };
  }

  const rawDef = flowsIndex.bouwFlow(flowId, {
    fixtureRef:    b.fixtureRef,
    virtueleZaAgb: b.virtueleZaAgb,
  });
  if (!rawDef) {
    return { flow: null, error: { status: 400, message: `Onbekende flow '${flowId}'` } };
  }

  try {
    const flow = registry.bouwFlowObject(rawDef);
    // ITEM-0209 — marker zodat de bronhouder-referentie-producer weet dat
    // de casus expliciet door de user is gekozen en dus `flow.fixtureRef`
    // moet gebruiken i.p.v. de default-mapping (CASUS_PER_FLOW). Zonder
    // deze marker zouden S7-VERZOEK-ZK / S9-UITSTEL-* / S9-AFSTEL-*
    // stilzwijgend terugvallen op hun spec-conforme referentie-casus
    // (07 / 03A / 03B-1) omdat de standaard flow-modules `fixtureRef='01A'`
    // als default dragen. De marker geeft de user-keuze voorrang.
    flow._casusOverride = true;
    return { flow, error: null };
  } catch (err) {
    // Vangnet voor overige validatiefouten uit `bouwFlowObject`
    // (bv. spoor='bronhouder' zonder bronhouderRaadpleging, ongeldige
    // volgorde, etc.). Blijft HTTP 400 met leesbare reden.
    return {
      flow: null,
      error: {
        status: 400,
        message: `Ongeldige casus-parametrisatie voor flow '${flowId}': ${err.message}`,
      },
    };
  }
}

module.exports = {
  bouwGeparametriseerdeFlow,
  // Test-hooks
  _internal: {
    GELDIGE_CASUS_SET,
  },
};

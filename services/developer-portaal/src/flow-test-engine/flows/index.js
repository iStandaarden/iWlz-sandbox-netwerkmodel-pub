// ═══════════════════════════════════════════════════════════════════
// flows/index.js — Registreert alle referentie-flows (ITEM-0073 Fase C)
// ───────────────────────────────────────────────────────────────────
// registreerAlle() is idempotent zolang de registry niet is gereset:
// eerste aanroep registreert, opvolgende aanroepen slaan bestaande over
// (i.p.v. Error op duplicaat) zodat het HTTP-endpoint en de CLI zonder
// bijwerking herhaaldelijk kunnen registreren.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const registry = require('../registry');

const alleFlows = [
  require('./flow-za-01'),
  require('./flow-za-02'),
  require('./flow-za-03'),
  // ITEM-0082 — S1 · Nieuwe toewijzing (eerste Laag-2-bedrijfssituatie).
  // Bundelt A-BEMSPEC-NIEUW (uit flow-za-01) + A-REGIEH-NIEUW (uit
  // flow-za-04) via het additief `triggers[]`-model. FLOW-ZA-04 zelf wordt
  // niet als zelfstandige flow geregistreerd; het atoom leeft primair als
  // trigger-entry in S1.
  require('./flow-s1'),
  // ITEM-0083 — S2 · Gewijzigde toewijzing. Bundelt A-BEMSPEC-GEWIJZIGD
  // (uit flow-za-02) + A-REGIEH-GEWIJZIGD (uit flow-za-05). FLOW-ZA-05
  // wordt niet als zelfstandige flow geregistreerd.
  require('./flow-s2'),
  // ITEM-0083 — S3 · Verwijderde toewijzing. Bundelt A-BEMSPEC-VERWIJDERD
  // (uit flow-za-03) + A-REGIEH-VERWIJDERD (uit flow-za-06). Beide atomen
  // zijn informerend (0 raadplegingen); pass = twee acks HTTP 200.
  // FLOW-ZA-06 wordt niet als zelfstandige flow geregistreerd.
  require('./flow-s3'),
  // ITEM-0085 — S4 · Informatieve toewijzing. Eerste LR-rakende afnemer-
  // situatie. Bundelt A-INFORMATIEF (uit flow-za-07) via `triggers[]` met
  // één entry: QBR-0003-ZA (BR, altijd verplicht) + QLR-0001-ZA (LR,
  // lrAfhankelijk:true — bij LR-uit overgeslagen). VOORLOPIG-status
  // wegens UCLR-0001 CAUTION (PIP-toegangscontrole nog niet formeel getoetst).
  // FLOW-ZA-07 wordt niet als zelfstandige flow geregistreerd.
  require('./flow-s4'),
  // ITEM-0086 — S7 · Aanmelden als aanbieder (verzoekaanbieder). EERSTE
  // bronhouder-situatie (spoor='bronhouder'). De leverancier is
  // LR-bronhouder: hij verzendt `NIEUW_VERZOEKAANBIEDER_AANBIEDER` naar de
  // sandbox, waarna de sandbox de leverancier-LR bevraagt met QLR-0002-ZA.
  // `lrAfhankelijk: true` op situatie-niveau (architectuurdoc §5.3):
  // hele situatie verborgen in keuzelijsten bij LR-uit.
  require('./flow-s7'),
  // ITEM-0087 Fase B — S7-completering. NIEUW_VERZOEK_ZORGKANTOOR naar de
  // sandbox als (verantwoordelijke) ZK; vervolg-raadpleging QLR-0004-ZK op
  // het leverancier-LR. Zelfde contract als S7-AANMELDEN-VERZOEKAANBIEDER
  // maar met ZK-perspectief (ontvangerIDType UZOVI).
  //
  // ITEM-0156 — behoudens voor backward-compat (oude archief-records renderen).
  // De reis-definitie referenceert deze flow-ID NIET meer; alle S7-varianten
  // in reizen B/E/F/G gebruiken de nieuwe geünificeerde S7-VERZOEK-flow.
  require('./flow-s7-zk'),
  // ITEM-0156 — S7-VERZOEK · geünificeerd Verzoek + VerzoekAanbieder.
  // Multi-trigger flow (`triggers[]` met per-entry `bronhouderRaadpleging`).
  // Vervangt S7-VERZOEK-ZK én S7-AANMELDEN-VERZOEKAANBIEDER in de reis-
  // catalogus per LRB0046/0047 + LRI0005: een Verzoek is één processtap
  // waarin de leverancier BEIDE entiteiten (Verzoek + VerzoekAanbieder-)
  // registreert en, afhankelijk van de andere-aanbieder-context, één of
  // twee notificaties verstuurt.
  require('./flow-s7-verzoek'),
  // ITEM-0087 Fase C — S8 · Levering starten + stoppen.
  //   S8-START: NIEUWE_LEVERINGPERIODE_ZORGKANTOOR → QLR-0006-ZK (raadplegend)
  //   S8-STOP:  VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR (informerend, holle pass)
  require('./flow-s8-start'),
  require('./flow-s8-stop'),
  // ITEM-0087 Fase D — S9 raadplegend (7 situaties). Elk met eigen trigger,
  // hergebruikt query-templates: S9-LEVERING-GEWIJZIGD gebruikt QLR-0006-ZK,
  // behandeling-* → QLR-0003-ZK, uitstel-* → QLR-0007-ZK, afstel-* → QLR-0008-ZK.
  require('./flow-s9-levering-gewijzigd'),
  require('./flow-s9-behandeling-nieuw'),
  require('./flow-s9-behandeling-gewijzigd'),
  require('./flow-s9-uitstel-nieuw'),
  require('./flow-s9-uitstel-gewijzigd'),
  require('./flow-s9-afstel-nieuw'),
  require('./flow-s9-afstel-gewijzigd'),
  // ITEM-0087 Fase E — S9 informerend (holle pass): 3 VERWIJDERD-*-varianten.
  require('./flow-s9-behandeling-stop'),
  require('./flow-s9-uitstel-stop'),
  require('./flow-s9-afstel-stop'),
];

function registreerAlle() {
  const geregistreerd = [];
  for (const mod of alleFlows) {
    const def = mod.definitie();
    if (registry.get(def.id)) { continue; }
    geregistreerd.push(registry.registerFlow(def));
  }
  return geregistreerd;
}

// ITEM-0209 — flow-module lookup op basis van de default-id. De id komt
// uit `mod.definitie().id`; die aanroep is casus-agnostisch (alle S-flows
// retourneren dezelfde id, ongeacht params). Zonder deze helper zou de
// server voor de casus-parametrisatie geen weg terug naar de module hebben.
function flowModuleVoorId(flowId) {
  if (!flowId || typeof flowId !== 'string') return null;
  for (const mod of alleFlows) {
    try {
      const def = mod.definitie();
      if (def && def.id === flowId) return mod;
    } catch (_) {
      // Modules die zonder params een throw doen slaan we over; bestaat in
      // theorie niet (alle definities zijn params-tolerant), maar we
      // beschermen tegen toekomstige uitbreiding.
    }
  }
  return null;
}

// ITEM-0209 — bouw een geparametriseerde flow-definitie voor de gevraagde
// casus/AGB. Retourneert de RUWE (niet-genormaliseerde) definitie zoals de
// module hem oplevert; aanroepers halen hem door `registry.bouwFlowObject`
// heen om de defaults + validatie te krijgen. Onbekende flowId → null.
function bouwFlow(flowId, params) {
  const mod = flowModuleVoorId(flowId);
  if (!mod) return null;
  return mod.definitie(params || {});
}

module.exports = {
  registreerAlle,
  alleFlows,
  flowModuleVoorId,
  bouwFlow,
};
